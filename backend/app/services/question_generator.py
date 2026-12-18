"""AI-powered question generation using Hugging Face Transformers, Sentence Transformers, spaCy, and TF-IDF."""

from dataclasses import dataclass
from functools import lru_cache
import random
import re
from typing import Any

import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
import torch
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

from app.core.config import get_settings
from app.services.nlp_preprocessor import PreprocessedDocument, ScoredSentence, preprocess_document_text


class QuestionGenerationError(RuntimeError):
    """Raised when question generation cannot be completed on the provided text."""


@dataclass
class GeneratedQuestionItem:
    question_type: str
    difficulty: str
    prompt: str
    options: list[str]
    correct_answer: str
    explanation: str
    source_excerpt: str


@lru_cache(maxsize=1)
def get_qg_model() -> tuple[Any, Any]:
    """Load the Hugging Face Seq2Seq question generation model and tokenizer once."""
    settings = get_settings()
    try:
        tokenizer = AutoTokenizer.from_pretrained(settings.HF_QG_MODEL, local_files_only=True)
        model = AutoModelForSeq2SeqLM.from_pretrained(settings.HF_QG_MODEL, local_files_only=True)
    except OSError:
        tokenizer = AutoTokenizer.from_pretrained(settings.HF_QG_MODEL)
        model = AutoModelForSeq2SeqLM.from_pretrained(settings.HF_QG_MODEL)
    model.eval()
    return tokenizer, model


@lru_cache(maxsize=1)
def get_embedding_model() -> SentenceTransformer:
    """Load the SentenceTransformer embedding model once for semantic similarity."""
    settings = get_settings()
    try:
        return SentenceTransformer(settings.EMBEDDING_MODEL, local_files_only=True)
    except Exception:
        return SentenceTransformer(settings.EMBEDDING_MODEL)


def _generate_with_t5(prompt_text: str, max_new_tokens: int = 64) -> str:
    """Run deterministic/beam-search inference on the cached Hugging Face T5 model."""
    tokenizer, model = get_qg_model()
    inputs = tokenizer(
        prompt_text,
        return_tensors="pt",
        truncation=True,
        max_length=512,
    )
    with torch.no_grad():
        output_ids = model.generate(
            **inputs,
            max_new_tokens=max_new_tokens,
            num_beams=3,
            early_stopping=True,
            no_repeat_ngram_size=2,
        )
    return tokenizer.decode(output_ids[0], skip_special_tokens=True).strip()


def _order_sentences_by_difficulty(
    sentences: list[ScoredSentence],
    difficulty: str,
) -> list[ScoredSentence]:
    """Prioritize sentences whose linguistic complexity matches the requested difficulty."""
    priority_map = {
        "easy": {"easy": 0, "medium": 1, "hard": 2},
        "medium": {"medium": 0, "easy": 1, "hard": 2},
        "hard": {"hard": 0, "medium": 1, "easy": 2},
    }
    order = priority_map.get(difficulty, priority_map["medium"])
    return sorted(
        sentences,
        key=lambda s: (order.get(s.difficulty_bucket, 1), -s.tfidf_score),
    )


def _pick_target_answer(
    sentence: ScoredSentence,
    top_keyword_terms: list[str],
    used_answers: set[str],
) -> tuple[str, str | None] | None:
    """Choose the best key concept or named entity in a sentence for MCQ / Fill-Blank."""
    candidates: list[tuple[str, str | None, int]] = []

    for ent in sentence.entities:
        ent_text = ent["text"].strip()
        if 3 <= len(ent_text) <= 45 and len(ent_text.split()) <= 5:
            candidates.append((ent_text, ent["label"], 3))

    for np_text in sentence.noun_phrases:
        cleaned = np_text.strip()
        if 3 <= len(cleaned) <= 45 and len(cleaned.split()) <= 4:
            lower = cleaned.lower()
            kw_bonus = 2 if any(kw in lower or lower in kw for kw in top_keyword_terms) else 0
            candidates.append((cleaned, None, 1 + kw_bonus))

    # Keep only candidates that appear cleanly inside the sentence and aren't already used
    valid: list[tuple[str, str | None, int]] = []
    seen_local: set[str] = set()
    for text, label, score in candidates:
        key = text.lower()
        if key in seen_local or key in used_answers:
            continue
        pattern = rf"(?<!\w){re.escape(text)}(?!\w)"
        if re.search(pattern, sentence.text, flags=re.IGNORECASE):
            seen_local.add(key)
            valid.append((text, label, score))

    if not valid:
        return None

    valid.sort(key=lambda item: (item[2], len(item[0])), reverse=True)
    best_text, best_label, _ = valid[0]
    return best_text, best_label


def _select_distractors(
    correct_answer: str,
    entity_label: str | None,
    preprocessed: PreprocessedDocument,
    context_sentence: str,
    embedder: SentenceTransformer,
) -> list[str]:
    """Select 3 plausible, non-duplicate distractors using NER labels and Cosine Similarity."""
    answer_lower = correct_answer.lower()
    is_proper_entity = entity_label is not None and any(ch.isupper() for ch in correct_answer)
    same_label_set = {
        ent["text"].strip(" .,;:!?\"'").lower()
        for ent in preprocessed.entities
        if entity_label and ent["label"] == entity_label
    }
    pool: list[str] = []
    seen: set[str] = {answer_lower}

    def add_candidate(raw: str, require_proper: bool = False) -> None:
        cleaned = raw.strip(" .,;:!?\"'")
        key = cleaned.lower()
        if not (2 <= len(cleaned) <= 50):
            return
        if require_proper and not any(ch.isupper() for ch in cleaned):
            return
        if key in seen or key in answer_lower or answer_lower in key:
            return
        seen.add(key)
        pool.append(cleaned)

    # 1. Prioritize entities of the exact same NER category (e.g., PERSON vs PERSON)
    if entity_label:
        for ent in preprocessed.entities:
            if ent["label"] == entity_label:
                add_candidate(ent["text"])

    # 2. Add remaining entities and multi-word noun phrases from the PDF
    for ent in preprocessed.entities:
        add_candidate(ent["text"])
    for np_text in preprocessed.noun_phrases:
        add_candidate(np_text, require_proper=is_proper_entity)
    if not is_proper_entity:
        for kw in preprocessed.top_keywords:
            add_candidate(kw["term"])

    selected: list[str] = []
    if pool:
        embeddings = embedder.encode([correct_answer, *pool], convert_to_numpy=True)
        ans_vec = embeddings[0:1]
        cand_vecs = embeddings[1:]
        sims = cosine_similarity(ans_vec, cand_vecs)[0]

        # Prefer same-NER-label candidates and semantic "sweet spot" (related, not identical)
        scored_pool = sorted(
            zip(pool, sims),
            key=lambda item: (
                0 if item[0].lower() in same_label_set else 1,
                0 if 0.15 <= float(item[1]) <= 0.80 else 1,
                abs(0.45 - float(item[1])),
            ),
        )
        for cand, sim in scored_pool:
            if float(sim) < 0.85:
                selected.append(cand)
            if len(selected) == 3:
                break

    # 3. If a very short PDF had fewer than 3 distinct candidates, ask Flan-T5 for alternatives
    if len(selected) < 3:
        raw_alts = _generate_with_t5(
            f"List 3 plausible wrong multiple-choice alternatives to '{correct_answer}' "
            f"based on this topic, separated by commas:\n{context_sentence}",
            max_new_tokens=48,
        )
        for part in re.split(r"[,;\n]+", raw_alts):
            cleaned = part.strip(" .-0123456789)")
            key = cleaned.lower()
            if (
                2 <= len(cleaned) <= 50
                and key not in seen
                and key not in answer_lower
                and answer_lower not in key
            ):
                seen.add(key)
                selected.append(cleaned)
                if len(selected) == 3:
                    break

    # Final safety net if an ultra-tiny input still lacks 3 distractors
    fallback_tags = ["None of the above", "All of the above", "Not mentioned in the text"]
    for tag in fallback_tags:
        if len(selected) == 3:
            break
        if tag.lower() not in seen:
            selected.append(tag)

    return selected[:3]


def _build_mcq_question(
    sentence: ScoredSentence,
    difficulty: str,
    preprocessed: PreprocessedDocument,
    embedder: SentenceTransformer,
    used_answers: set[str],
) -> GeneratedQuestionItem | None:
    """Generate a single verified MCQ from an informative sentence."""
    top_terms = [kw["term"].lower() for kw in preprocessed.top_keywords]
    picked = _pick_target_answer(sentence, top_terms, used_answers)
    if picked is None:
        return None

    correct_answer, entity_label = picked
    masked = re.sub(
        rf"(?<!\w){re.escape(correct_answer)}(?!\w)",
        "this concept",
        sentence.text,
        count=1,
        flags=re.IGNORECASE,
    )

    prompt_1 = (
        f"Generate one clear {difficulty} quiz question whose answer is '{correct_answer}'. "
        f"Do not write '{correct_answer}' inside the question.\n"
        f"Context: {sentence.text}\nQuestion:"
    )
    question_text = _generate_with_t5(prompt_1, max_new_tokens=56)

    # Retry with masked context if T5 echoed the answer verbatim or produced a weak fragment
    if len(question_text) < 15 or correct_answer.lower() in question_text.lower():
        prompt_2 = (
            f"Write one clear {difficulty} question asking what replaces 'this concept' in:\n"
            f"{masked}\nQuestion:"
        )
        question_text = _generate_with_t5(prompt_2, max_new_tokens=56)

    if len(question_text) < 15 or correct_answer.lower() in question_text.lower():
        blanked_for_mcq = re.sub(
            rf"(?<!\w){re.escape(correct_answer)}(?!\w)",
            "______",
            sentence.text,
            count=1,
            flags=re.IGNORECASE,
        )
        question_text = f"Which term correctly completes the statement: \"{blanked_for_mcq}\"?"

    if not question_text.endswith("?"):
        question_text = question_text.rstrip(".") + "?"

    distractors = _select_distractors(
        correct_answer=correct_answer,
        entity_label=entity_label,
        preprocessed=preprocessed,
        context_sentence=sentence.text,
        embedder=embedder,
    )
    options = [correct_answer, *distractors]
    random.shuffle(options)

    used_answers.add(correct_answer.lower())
    return GeneratedQuestionItem(
        question_type="mcq",
        difficulty=difficulty,
        prompt=question_text,
        options=options,
        correct_answer=correct_answer,
        explanation=f"According to the document: \"{sentence.text}\"",
        source_excerpt=sentence.text,
    )


def _build_fill_blank_question(
    sentence: ScoredSentence,
    difficulty: str,
    preprocessed: PreprocessedDocument,
    used_answers: set[str],
) -> GeneratedQuestionItem | None:
    """Create a fill-in-the-blank question by masking the top key concept."""
    top_terms = [kw["term"].lower() for kw in preprocessed.top_keywords]
    picked = _pick_target_answer(sentence, top_terms, used_answers)
    if picked is None:
        return None

    correct_answer, _ = picked
    blanked = re.sub(
        rf"(?<!\w){re.escape(correct_answer)}(?!\w)",
        "______",
        sentence.text,
        count=1,
        flags=re.IGNORECASE,
    )
    if "______" not in blanked:
        return None

    used_answers.add(correct_answer.lower())
    return GeneratedQuestionItem(
        question_type="fill_blank",
        difficulty=difficulty,
        prompt=f"Fill in the blank: {blanked}",
        options=[],
        correct_answer=correct_answer,
        explanation=f"The exact missing term from the source text is '{correct_answer}'.",
        source_excerpt=sentence.text,
    )


def _build_short_answer_question(
    sentence: ScoredSentence,
    neighbor_sentence: ScoredSentence | None,
    difficulty: str,
    embedder: SentenceTransformer,
) -> GeneratedQuestionItem | None:
    """Generate an open-ended short-answer question and grounded reference answer."""
    context = sentence.text
    if difficulty == "hard" and neighbor_sentence is not None:
        context = f"{sentence.text} {neighbor_sentence.text}"

    q_prompt = (
        f"Write one {difficulty} open-ended short-answer study question based on this text:\n"
        f"{context}\nQuestion:"
    )
    question_text = _generate_with_t5(q_prompt, max_new_tokens=60)
    if len(question_text) < 15:
        return None
    if not question_text.endswith("?"):
        question_text = question_text.rstrip(".") + "?"

    a_prompt = (
        f"Answer the question concisely in 1 or 2 sentences using only the passage.\n"
        f"Passage: {context}\nQuestion: {question_text}\nAnswer:"
    )
    ref_answer = _generate_with_t5(a_prompt, max_new_tokens=72)

    # Pick the sentence within context that best matches the generated question
    candidate_sents = [sentence.text]
    if neighbor_sentence is not None and difficulty == "hard":
        candidate_sents.append(neighbor_sentence.text)

    if len(candidate_sents) > 1:
        q_and_sents = embedder.encode([question_text, *candidate_sents], convert_to_numpy=True)
        q_sims = cosine_similarity(q_and_sents[0:1], q_and_sents[1:])[0]
        best_sentence = candidate_sents[int(np.argmax(q_sims))]
    else:
        best_sentence = sentence.text

    # Verify reference answer is genuinely grounded in the best matching sentence via Cosine Similarity
    if len(ref_answer.split()) < 3:
        ref_answer = best_sentence
    else:
        vecs = embedder.encode([best_sentence, ref_answer], convert_to_numpy=True)
        sim = float(cosine_similarity(vecs[0:1], vecs[1:2])[0][0])
        if sim < 0.25 or ref_answer.lower() == question_text.lower():
            ref_answer = best_sentence

    return GeneratedQuestionItem(
        question_type="short_answer",
        difficulty=difficulty,
        prompt=question_text,
        options=[],
        correct_answer=ref_answer,
        explanation=f"Grounded in source passage: \"{context}\"",
        source_excerpt=context,
    )


def _is_duplicate_prompt(
    candidate_prompt: str,
    accepted_embeddings: list[np.ndarray],
    embedder: SentenceTransformer,
    threshold: float = 0.84,
) -> tuple[bool, np.ndarray]:
    """Check whether a generated question is semantically too similar to an existing one."""
    cand_vec = embedder.encode([candidate_prompt], convert_to_numpy=True)
    if accepted_embeddings:
        matrix = np.vstack(accepted_embeddings)
        sims = cosine_similarity(cand_vec, matrix)[0]
        if float(sims.max()) >= threshold:
            return True, cand_vec
    return False, cand_vec


def generate_questions_from_text(
    document_text: str,
    difficulty: str,
    question_types: list[str],
    num_questions: int,
    preprocessed: PreprocessedDocument | None = None,
) -> list[GeneratedQuestionItem]:
    """Generate a balanced, deduplicated set of AI questions from document text."""
    doc_data = preprocessed or preprocess_document_text(document_text)
    if not doc_data.sentences:
        raise QuestionGenerationError(
            "Could not find enough structured sentences in this PDF to generate questions."
        )

    embedder = get_embedding_model()
    ordered_sentences = _order_sentences_by_difficulty(doc_data.sentences, difficulty)

    # Build a round-robin schedule across the requested question types
    target_types = [question_types[i % len(question_types)] for i in range(num_questions)]
    generated: list[GeneratedQuestionItem] = []
    accepted_embeddings: list[np.ndarray] = []
    used_answers: set[str] = set()
    used_sentence_indices: set[int] = set()

    def try_generate_for_type(q_type: str, enforce_dedup: bool = True) -> GeneratedQuestionItem | None:
        for idx, sent in enumerate(ordered_sentences):
            if enforce_dedup and idx in used_sentence_indices:
                continue

            item: GeneratedQuestionItem | None = None
            if q_type == "mcq":
                item = _build_mcq_question(sent, difficulty, doc_data, embedder, used_answers)
            elif q_type == "fill_blank":
                item = _build_fill_blank_question(sent, difficulty, doc_data, used_answers)
            elif q_type == "short_answer":
                neighbor = ordered_sentences[idx + 1] if idx + 1 < len(ordered_sentences) else None
                item = _build_short_answer_question(sent, neighbor, difficulty, embedder)

            if item is None:
                continue

            is_dup, cand_vec = _is_duplicate_prompt(
                item.prompt,
                accepted_embeddings,
                embedder,
            )
            if enforce_dedup and is_dup:
                continue

            used_sentence_indices.add(idx)
            accepted_embeddings.append(cand_vec)
            return item
        return None

    for q_type in target_types:
        created = try_generate_for_type(q_type, enforce_dedup=True)
        # If a specific type couldn't match unused sentences, try remaining requested types
        if created is None:
            for fallback_type in question_types:
                if fallback_type != q_type:
                    created = try_generate_for_type(fallback_type, enforce_dedup=True)
                    if created is not None:
                        break
        # If the PDF is short and all sentences were visited once, allow reusing another sentence with a different type
        if created is None and len(ordered_sentences) >= 1:
            used_sentence_indices.clear()
            created = try_generate_for_type(q_type, enforce_dedup=False)

        if created is not None:
            generated.append(created)

    if not generated:
        raise QuestionGenerationError(
            "Unable to generate questions from this document. Try uploading a PDF with richer text content."
        )

    return generated
