export enum Difficulty {
  EASY = "Easy",
  MEDIUM = "Medium",
  HARD = "Hard"
}

export enum QuestionType {
  MCQ = "MCQ",
  TRUE_FALSE = "TrueFalse",
  FILL_BLANK = "FillBlank",
  SHORT_ANSWER = "ShortAnswer"
}

export enum BloomsLevel {
  REMEMBER = "Remember",
  UNDERSTAND = "Understand",
  APPLY = "Apply",
  ANALYZE = "Analyze",
  EVALUATE = "Evaluate"
}

export interface Question {
  question_id: number;
  type: QuestionType;
  blooms_level: BloomsLevel;
  question: string;
  options: string[] | null;
  correct_answer: string;
  explanation: string;
  topic_tag: string;
}

export interface QuizMetadata {
  difficulty: Difficulty;
  total_questions: number;
  blooms_levels_used: BloomsLevel[];
}

export interface QuizResponse {
  quiz_metadata: QuizMetadata;
  questions: Question[];
}

export interface RevisionSheet {
  title: string;
  summary: string;
  key_concepts: {
    term: string;
    definition: string;
  }[];
  study_tips: string[];
  mnemonics: {
    concept: string;
    mnemonic: string;
  }[];
  practice_prompts: string[];
}

export interface WeaknessPrediction {
  common_mistakes: {
    topic: string;
    mistake: string;
    correction: string;
  }[];
  common_traps: {
    trap: string;
    how_to_avoid: string;
  }[];
  memory_tips: string[];
  important_formulas: {
    name: string;
    formula: string;
    context: string;
  }[];
  rapid_questions: {
    question: string;
    answer: string;
  }[];
}
