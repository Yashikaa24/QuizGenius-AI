"""NLP preprocessing, entity recognition, and TF-IDF keyword/sentence scoring."""

from dataclasses import dataclass
from functools import lru_cache
import re
from typing import Any

import nltk
from nltk.corpus import stopwords
from nltk.tokenize import sent_tokenize
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
import spacy

RELEVANT_ENTITY_LABELS = {
    "PERSON",
    "ORG",
    "GPE",
    "LOC",
    "EVENT",
    "PRODUCT",
    "LAW",
    "WORK_OF_ART",
    "DATE",
    "NORP",
    "FAC",
    "LANGUAGE",
}

DEFINITION_CUES = (
    " is a ",
    " is an ",
    " refers to ",
    " defined as ",
    " means ",
    " consists of ",
    " known as ",
)


@dataclass
class ScoredSentence:
    text: str
    word_count: int
    tfidf_score: float
    entities: list[dict[str, str]]
    noun_phrases: list[str]
    difficulty_bucket: str


@dataclass
class PreprocessedDocument:
    top_keywords: list[dict[str, Any]]
    entities: list[dict[str, str]]
    noun_phrases: list[str]
    sentences: list[ScoredSentence]


def ensure_nltk_resources() -> None:
    """Verify required NLTK tokenizers and stopwords are present locally."""
    resources = [
        ("tokenizers/punkt", "punkt"),
        ("tokenizers/punkt_tab", "punkt_tab"),
        ("corpora/stopwords", "stopwords"),
    ]
    for path, pkg in resources:
        try:
            nltk.data.find(path)
        except LookupError:
            nltk.download(pkg, quiet=True)


@lru_cache(maxsize=1)
def get_spacy_nlp():
    """Load the spaCy English pipeline once and cache it in memory."""
    try:
        return spacy.load("en_core_web_sm")
    except OSError as exc:
        raise RuntimeError(
            "spaCy model 'en_core_web_sm' is not installed. "
            "Run: python -m spacy download en_core_web_sm"
        ) from exc


def _is_informative_sentence(sentence: str) -> bool:
    """Filter out noisy PDF fragments, TOC lines, URLs, and overly short/long lines."""
    if len(sentence) < 35:
        return False
    if "...." in sentence or "http://" in sentence or "https://" in sentence:
        return False
    words = sentence.split()
    if not (7 <= len(words) <= 65):
        return False
    alpha_chars = sum(1 for ch in sentence if ch.isalpha())
    if alpha_chars / max(len(sentence), 1) < 0.55:
        return False
    return True


def _clean_phrase(phrase: str) -> str:
    """Strip leading articles/whitespace and trailing punctuation from noun phrases."""
    cleaned = re.sub(r"^(?:the|a|an|this|that|these|those|its|their)\s+", "", phrase.strip(), flags=re.IGNORECASE)
    cleaned = cleaned.strip(" .,;:!?()[]{}\"'")
    return re.sub(r"\s+", " ", cleaned)


def _classify_sentence_difficulty(
    sentence: str,
    word_count: int,
    entity_count: int,
    tfidf_score: float,
) -> str:
    """Assign each sentence an initial difficulty suitability bucket."""
    lower = sentence.lower()
    has_definition_cue = any(cue in lower for cue in DEFINITION_CUES)
    clause_markers = lower.count(",") + lower.count(";") + sum(
        1 for word in ("because", "although", "whereas", "however", "therefore", "consequently")
        if f" {word} " in lower
    )

    if word_count <= 21 and (has_definition_cue or clause_markers == 0):
        return "easy"
    if word_count >= 25 or clause_markers >= 2 or (entity_count >= 3 and tfidf_score > 0.25):
        return "hard"
    return "medium"


def preprocess_document_text(text: str) -> PreprocessedDocument:
    """Run NLTK sentence splitting, TF-IDF ranking, and spaCy NER on document text."""
    ensure_nltk_resources()
    nlp = get_spacy_nlp()

    raw_sentences = sent_tokenize(text)
    clean_sentences = [
        re.sub(r"\s+", " ", s).strip()
        for s in raw_sentences
        if _is_informative_sentence(s)
    ]

    # Deduplicate exact repeated headers/footers while preserving order
    seen_sents: set[str] = set()
    unique_sentences: list[str] = []
    for sent in clean_sentences:
        key = sent.lower()
        if key not in seen_sents:
            seen_sents.add(key)
            unique_sentences.append(sent)

    if not unique_sentences:
        # Fall back to chunking by period/newline if PDF used unusual punctuation
        fallback_chunks = [
            re.sub(r"\s+", " ", part).strip()
            for part in re.split(r"(?<=[.!?])\s+|\n{2,}", text)
            if len(part.split()) >= 7
        ]
        unique_sentences = fallback_chunks[:120]

    # TF-IDF across sentences for keyword extraction and sentence importance
    stop_words = list(stopwords.words("english"))
    top_keywords: list[dict[str, Any]] = []
    sentence_tfidf_scores: list[float] = [0.0] * len(unique_sentences)

    if unique_sentences:
        vectorizer = TfidfVectorizer(
            stop_words=stop_words,
            ngram_range=(1, 2),
            max_features=80,
            token_pattern=r"(?u)\b[A-Za-z][A-Za-z0-9\-]{2,}\b",
        )
        try:
            tfidf_matrix = vectorizer.fit_transform(unique_sentences)
            feature_names = vectorizer.get_feature_names_out()
            mean_weights = np.asarray(tfidf_matrix.mean(axis=0)).ravel()
            top_indices = mean_weights.argsort()[::-1][:15]
            top_keywords = [
                {
                    "term": str(feature_names[idx]),
                    "score": round(float(mean_weights[idx]), 4),
                }
                for idx in top_indices
                if mean_weights[idx] > 0
            ]
            row_sums = np.asarray(tfidf_matrix.sum(axis=1)).ravel()
            max_row = float(row_sums.max()) if len(row_sums) and row_sums.max() > 0 else 1.0
            sentence_tfidf_scores = [round(float(val / max_row), 4) for val in row_sums]
        except ValueError:
            top_keywords = []

    # spaCy NER and noun-phrase extraction (bounded for fast CPU latency)
    analysis_sample = " ".join(unique_sentences)[:120_000]
    doc = nlp(analysis_sample)

    seen_entities: dict[str, dict[str, str]] = {}
    for ent in doc.ents:
        cleaned_ent = _clean_phrase(ent.text)
        if ent.label_ in RELEVANT_ENTITY_LABELS and 2 <= len(cleaned_ent) <= 60:
            key = cleaned_ent.lower()
            if key not in seen_entities:
                seen_entities[key] = {"text": cleaned_ent, "label": ent.label_}

    entities_list = list(seen_entities.values())[:30]

    seen_nps: set[str] = set()
    noun_phrases_list: list[str] = []
    for chunk in doc.noun_chunks:
        cleaned_np = _clean_phrase(chunk.text)
        words = cleaned_np.split()
        if 1 <= len(words) <= 4 and 3 <= len(cleaned_np) <= 45:
            if not any(tok.is_stop for tok in chunk if len(words) == 1):
                key = cleaned_np.lower()
                if key not in seen_nps:
                    seen_nps.add(key)
                    noun_phrases_list.append(cleaned_np)

    # Analyze individual sentences (cap at 120 sentences for responsive processing)
    scored_sentences: list[ScoredSentence] = []
    for idx, sent_text in enumerate(unique_sentences[:120]):
        sent_doc = nlp(sent_text)
        sent_entities = [
            {"text": _clean_phrase(ent.text), "label": ent.label_}
            for ent in sent_doc.ents
            if ent.label_ in RELEVANT_ENTITY_LABELS and len(_clean_phrase(ent.text)) >= 2
        ]
        sent_nps = []
        for chunk in sent_doc.noun_chunks:
            cleaned_np = _clean_phrase(chunk.text)
            if 3 <= len(cleaned_np) <= 45 and len(cleaned_np.split()) <= 4:
                sent_nps.append(cleaned_np)

        word_count = len(sent_text.split())
        tfidf_val = sentence_tfidf_scores[idx] if idx < len(sentence_tfidf_scores) else 0.0
        bucket = _classify_sentence_difficulty(
            sent_text,
            word_count=word_count,
            entity_count=len(sent_entities),
            tfidf_score=tfidf_val,
        )
        scored_sentences.append(
            ScoredSentence(
                text=sent_text,
                word_count=word_count,
                tfidf_score=tfidf_val,
                entities=sent_entities,
                noun_phrases=sent_nps,
                difficulty_bucket=bucket,
            )
        )

    scored_sentences.sort(key=lambda s: s.tfidf_score, reverse=True)
    return PreprocessedDocument(
        top_keywords=top_keywords,
        entities=entities_list,
        noun_phrases=noun_phrases_list[:60],
        sentences=scored_sentences,
    )
