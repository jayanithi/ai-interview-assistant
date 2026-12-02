
from ai_engine.ollama_api import generate_content


ROLE_FALLBACKS = {
    "python developer": [
        "What are the main features of Python?",
        "What is the difference between a list and a tuple?",
        "Explain OOP concepts in Python.",
        "What is the difference between a decorator and a generator?",
        "How does exception handling work in Python?",
        "What is the difference between Django and Flask?",
        "How do you create and consume a REST API using Python?"
    ],
    "frontend developer": [
        "What is the difference between HTML and HTML5?",
        "Explain the CSS box model.",
        "What is the difference between var, let and const in JavaScript?",
        "What is the Virtual DOM in React?",
        "What are React hooks?",
        "What is the difference between props and state?",
        "How do you manage API calls in a React application?"
    ],
    "backend developer": [
        "What is the role of a backend developer?",
        "Explain Django's MVT architecture.",
        "What is a REST API?",
        "What is the difference between GET and POST?",
        "How does JWT authentication work?",
        "How do you connect Python applications with MongoDB?",
        "How do you handle errors in backend applications?"
    ],
    "full stack developer": [
        "What is the difference between frontend and backend development?",
        "How does React communicate with a Django backend?",
        "What is REST API and why is it used?",
        "How do you implement authentication in a full stack application?",
        "How do you connect a React application with MongoDB through a backend?",
        "What is the difference between SQL and NoSQL databases?",
        "How do you debug an issue across frontend and backend?"
    ],
    "ai/ml engineer": [
        "What is the difference between Artificial Intelligence, Machine Learning and Deep Learning?",
        "Explain supervised and unsupervised learning.",
        "What is overfitting in Machine Learning?",
        "What is the difference between classification and regression?",
        "What is a neural network?",
        "What is the role of TensorFlow and PyTorch?",
        "What is Natural Language Processing?"
    ],
    "data analyst": [
        "What is the difference between SQL and NoSQL?",
        "Explain the difference between INNER JOIN and LEFT JOIN.",
        "How do you handle missing values in a dataset?",
        "What is data cleaning?",
        "What is the difference between a measure and a calculated column in Power BI?",
        "How do you use Python for data analysis?",
        "How would you explain insights from a dashboard to a non-technical person?"
    ],
    "genai developer": [
        "What is Generative AI?",
        "What is a Large Language Model?",
        "What is prompt engineering?",
        "What is Retrieval Augmented Generation?",
        "What are embeddings in AI applications?",
        "What is the difference between fine-tuning and RAG?",
        "How do you integrate an LLM into a Python application?"
    ]
}


def clean_question(line):
    line = line.strip()

    # Remove numbering and bullet symbols
    import re
    line = re.sub(r"^\s*(?:\d+[\.\)]|[-*•])\s*", "", line)

    line = line.strip().strip('"').strip("'")

    if not line:
        return ""

    if "?" not in line:
        return ""

    return line


def generate_interview_questions(role, skills):

    role_key = role.strip().lower()

    fallback = ROLE_FALLBACKS.get(
        role_key,
        [
            f"What are the important concepts in {role}?",
            f"Which tools and technologies are commonly used in {role}?",
            f"Explain a project related to {role}.",
            f"What challenges do professionals face in {role}?",
            f"How do you troubleshoot problems in {role}?",
            f"How do you ensure quality in {role} projects?",
            f"Why are you interested in working as a {role}?"
        ]
    )

    prompt = f"""
You are an experienced technical interviewer.

Generate exactly 7 interview questions for this job role.

JOB ROLE: {role}

RELEVANT SKILLS:
{', '.join(skills)}

STRICT RULES:
- Generate exactly 7 questions.
- Every question must be directly related to the selected job role.
- Test technical knowledge and practical problem-solving.
- Do not ask generic HR questions.
- Do not include answers or explanations.
- One question per line.
- Do not add headings or introductions.
- Do not mix questions from other job roles.
"""

    result = generate_content(prompt)

    questions = []
    seen = set()

    if result:
        for line in result.splitlines():
            question = clean_question(line)

            if not question:
                continue

            key = question.lower()

            if key not in seen:
                questions.append(question)
                seen.add(key)

            if len(questions) == 7:
                break

    # Fill missing questions with role-specific fallback questions
    for question in fallback:

        if len(questions) >= 7:
            break

        key = question.lower()

        if key not in seen:
            questions.append(question)
            seen.add(key)

    return questions[:7]
