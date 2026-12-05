import type { Metadata } from "next";
import QuizClient from "./QuizClient";
export const metadata: Metadata = {
  title: "AI Quiz: From Prompts to Predictions",
  description: "A free online NIMBLUX quiz for beginners. 15 questions about AI, machine learning, prompting and responsible AI.",
  alternates: { canonical: "https://www.nimblux.xyz/ai-quiz" },
};
export default function AIQuizPage() {
  return <QuizClient />;
}
