import { GoogleGenAI, Type } from "@google/genai";
import { Difficulty, QuizResponse, RevisionSheet, WeaknessPrediction } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generateWeaknessPrediction(notes: string): Promise<WeaknessPrediction> {
  const model = "gemini-3.1-pro-preview";

  const prompt = `
    You are an AI Educational Strategist and Expert Tutor.
    Analyze the provided study notes to predict student weaknesses, common traps, and provide memory aids.
    
    The output must include:
    1. Common Mistakes: Topics where students typically struggle, the mistake, and the correction.
    2. Common Traps: Subtle tricks or "traps" in the material and how to avoid them.
    3. Memory Tips: 5 specific memory tips or mnemonics for this specific material.
    4. Important Formulas: Key formulas, their names, and context for use.
    5. Rapid Questions: 3 quick-fire questions and their answers for rapid recall.

    STUDY NOTES:
    ${notes}
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          common_mistakes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                mistake: { type: Type.STRING },
                correction: { type: Type.STRING }
              },
              required: ["topic", "mistake", "correction"]
            }
          },
          common_traps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                trap: { type: Type.STRING },
                how_to_avoid: { type: Type.STRING }
              },
              required: ["trap", "how_to_avoid"]
            }
          },
          memory_tips: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            minItems: 5,
            maxItems: 5
          },
          important_formulas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                formula: { type: Type.STRING },
                context: { type: Type.STRING }
              },
              required: ["name", "formula", "context"]
            }
          },
          rapid_questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                answer: { type: Type.STRING }
              },
              required: ["question", "answer"]
            },
            minItems: 3,
            maxItems: 3
          }
        },
        required: ["common_mistakes", "common_traps", "memory_tips", "important_formulas", "rapid_questions"]
      }
    }
  });

  const text = response.text;
  if (!text) {
    throw new Error("Failed to generate weakness prediction.");
  }

  return JSON.parse(text) as WeaknessPrediction;
}

export async function generateRevisionSheet(notes: string): Promise<RevisionSheet> {
  const model = "gemini-3.1-pro-preview";

  const prompt = `
    You are an AI Education Specialist.
    Your task is to create a "Smart Revision Sheet" from the provided study notes.
    The revision sheet should be concise, highly structured, and designed for rapid review.

    STUDY NOTES:
    ${notes}
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          key_concepts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                definition: { type: Type.STRING }
              },
              required: ["term", "definition"]
            }
          },
          study_tips: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          mnemonics: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                concept: { type: Type.STRING },
                mnemonic: { type: Type.STRING }
              },
              required: ["concept", "mnemonic"]
            }
          },
          practice_prompts: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["title", "summary", "key_concepts", "study_tips", "mnemonics", "practice_prompts"]
      }
    }
  });

  const text = response.text;
  if (!text) {
    throw new Error("Failed to generate revision sheet.");
  }

  return JSON.parse(text) as RevisionSheet;
}

export async function generateQuiz(
  notes: string,
  difficulty: Difficulty,
  numQuestions: number
): Promise<QuizResponse> {
  const model = "gemini-3.1-pro-preview";

  const prompt = `
    You are an AI Educational Assessment Generator.
    Your task is to convert the provided study notes into a structured quiz.

    INPUT PARAMETERS:
    Difficulty Level: ${difficulty}
    Number of Questions: ${numQuestions}
    Question Types Allowed: MCQ, True/False, Fill in the Blanks, Short Answer
    Include Explanations: Yes
    Bloom’s Taxonomy Mapping: Yes

    DIFFICULTY RULES:
    If Difficulty = Easy:
    - Focus on definitions, direct facts, and simple recall.
    - Avoid multi-step reasoning.

    If Difficulty = Medium:
    - Include conceptual understanding and reasoning-based questions.
    - Some application-based questions allowed.

    If Difficulty = Hard:
    - Include case-based, multi-concept, analytical, or numerical reasoning questions.
    - Use higher-order thinking (Application, Analysis, Evaluation).

    NOTES TO CONVERT:
    ${notes}
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          quiz_metadata: {
            type: Type.OBJECT,
            properties: {
              difficulty: { type: Type.STRING },
              total_questions: { type: Type.NUMBER },
              blooms_levels_used: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["difficulty", "total_questions", "blooms_levels_used"]
          },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question_id: { type: Type.NUMBER },
                type: { type: Type.STRING },
                blooms_level: { type: Type.STRING },
                question: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  nullable: true
                },
                correct_answer: { type: Type.STRING },
                explanation: { type: Type.STRING },
                topic_tag: { type: Type.STRING }
              },
              required: [
                "question_id",
                "type",
                "blooms_level",
                "question",
                "correct_answer",
                "explanation",
                "topic_tag"
              ]
            }
          }
        },
        required: ["quiz_metadata", "questions"]
      }
    }
  });

  const text = response.text;
  if (!text) {
    throw new Error("Failed to generate quiz content.");
  }

  return JSON.parse(text) as QuizResponse;
}
