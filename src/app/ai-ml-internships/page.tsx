import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "AI and ML Internships for College Students | NIMBLUX",
  description:
    "Discover verified Artificial Intelligence, Machine Learning, Data Science, and LLM internships. Work with PyTorch, TensorFlow, Hugging Face, and Python on cutting-edge models.",
  alternates: {
    canonical: "https://www.nimblux.xyz/ai-ml-internships",
  },
  openGraph: {
    title: "AI and ML Internships for College Students | NIMBLUX",
    description:
      "Find verified AI/ML research and engineering internships. Verified stipends, zero application fees.",
    url: "https://www.nimblux.xyz/ai-ml-internships",
  },
};

export default async function AiMlInternshipsPage() {
  const currentUser = await getCurrentUser();

  const opportunities = await prisma.opportunity.findMany({
    where: {
      category: "internships",
      status: "APPROVED",
      deadline: { gte: new Date() },
      OR: [
        { title: { contains: "AI", mode: "insensitive" } },
        { title: { contains: "machine learning", mode: "insensitive" } },
        { title: { contains: "data science", mode: "insensitive" } },
        { title: { contains: "NLP", mode: "insensitive" } },
        { title: { contains: "computer vision", mode: "insensitive" } },
        { description: { contains: "machine learning", mode: "insensitive" } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 12,
  });

  let bookmarkedIds = new Set<string>();
  if (currentUser) {
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: currentUser.id },
      select: { opportunityId: true },
    });
    bookmarkedIds = new Set(bookmarks.map((b) => b.opportunityId));
  }

  return (
    <OpportunityLandingPage
      title="AI & Machine Learning Internships for Students"
      eyebrow="GENAI • LLMS • PYTORCH • DATA SCIENCE"
      description="Connect with AI research labs, autonomous systems teams, and machine learning startups. Build LLM fine-tuning pipelines, RAG systems, computer vision models, and data pipelines with mentorship."
      canonicalUrl="https://www.nimblux.xyz/ai-ml-internships"
      opportunities={opportunities}
      bookmarkedIds={bookmarkedIds}
      guideSection={{
        heading: "Breaking Into AI & Machine Learning as an Undergraduate",
        subheading: "Recruiters receive thousands of generic certificates. Here is what actually distinguishes a high-caliber student ML applicant:",
        points: [
          {
            title: "Build Beyond Basic Jupyter Notebooks",
            desc: "Notebooks don't prove engineering ability. Build end-to-end ML applications: a fine-tuned model served through a FastAPI backend with a React UI and Docker containerization.",
          },
          {
            title: "Master Modern Applied AI Stacks",
            desc: "Focus on PyTorch, Hugging Face Transformers, LangChain/LlamaIndex, Vector Databases (Pinecone/Chroma/Qdrant), and evaluation frameworks. Applied RAG and agentic workflows are currently in peak demand.",
          },
          {
            title: "Contribute to Open Data & Reproducibility",
            desc: "Publish your datasets and model weights on Hugging Face Spaces. Having a popular Hugging Face demo or Kaggle competition medal carries tremendous credibility with hiring teams.",
          },
          {
            title: "Math & Statistical Intuition",
            desc: "Be prepared to explain gradient descent, loss functions, attention mechanisms, precision/recall trade-offs, and data cleaning strategies clearly during technical discussions.",
          },
        ],
      }}
      faqs={[
        {
          question: "Do I need a Master's or PhD for AI/ML internships?",
          answer: "Not for applied AI engineering roles. While pure research labs often prefer graduate researchers, most startups and technology firms readily hire undergraduate interns who can deploy and fine-tune models effectively.",
        },
        {
          question: "What math topics are most important for ML interviews?",
          answer: "Linear algebra (matrix multiplication, eigenvectors), multivariable calculus (gradients, partial derivatives), and probability & statistics (distributions, Bayes' theorem, hypothesis testing).",
        },
        {
          question: "Where can I find free computing resources for training models?",
          answer: "Google Colab (free T4 GPU), Kaggle Notebooks (weekly GPU quota), and Lightning AI offer free cloud GPU hours suitable for student projects and fine-tuning.",
        },
      ]}
      relatedLinks={[
        { title: "Software Development Internships", href: "/software-development-internships" },
        { title: "Online Hackathons", href: "/online-hackathons" },
        { title: "Free Courses with Certificates", href: "/free-courses-with-certificates" },
        { title: "AI Hackathons", href: "/hackathons" },
      ]}
    />
  );
}
