import os
import sqlite3
from dotenv import load_dotenv
from google import genai

load_dotenv()
from datetime import datetime
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)
DB_PATH = os.path.join(os.path.dirname(__file__), "learning.db")

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS topic_progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                class_name TEXT NOT NULL,
                subject TEXT NOT NULL,
                topic TEXT NOT NULL,
                status TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS quiz_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                class_name TEXT NOT NULL,
                subject TEXT NOT NULL,
                topic TEXT NOT NULL,
                total_questions INTEGER NOT NULL,
                score INTEGER NOT NULL,
                completed_at TEXT NOT NULL
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS quiz_mistakes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                class_name TEXT NOT NULL,
                subject TEXT NOT NULL,
                topic TEXT NOT NULL,
                question TEXT NOT NULL,
                selected_answer TEXT NOT NULL,
                correct_answer TEXT NOT NULL,
                explanation TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)

def demo_answer(question, class_name, subject, topic):
    """A no-API demo response so the project runs immediately."""
    q = question.lower()
    if "photosynthesis" in q:
        return ("Photosynthesis is the process by which green plants make their own food. "
                "They use sunlight, water and carbon dioxide to produce glucose (food) and oxygen. "
                "Example: A green leaf absorbs sunlight with chlorophyll. "
                "Remember: sunlight + water + carbon dioxide → glucose + oxygen.")
    if "pythagoras" in q or "right triangle" in q:
        return ("Pythagoras' theorem applies to a right-angled triangle. "
                "It says: (hypotenuse)² = (base)² + (perpendicular)². "
                "Example: if the two shorter sides are 3 cm and 4 cm, then the hypotenuse is "
                "√(3² + 4²) = √25 = 5 cm.")
    if "fraction" in q:
        return ("A fraction represents a part of a whole. In 3/4, 3 is the numerator "
                "(parts selected) and 4 is the denominator (equal parts in total). "
                "Example: if a pizza is divided into 4 equal slices and you eat 3, you ate 3/4.")
    if "force" in q:
        return ("A force is a push or a pull that can change an object's motion, direction or shape. "
                "Its SI unit is the newton (N). Example: pushing a stationary trolley makes it move.")
    return (f"Let's understand this step by step for {class_name}, {subject}. "
            f"Your question is: “{question}”.\n\n"
            "1. Start with the meaning: identify the main idea or definition.\n"
            "2. Break it into smaller parts and learn one part at a time.\n"
            "3. Connect it to a simple real-life example.\n\n"
            "This is the demo tutor response. To get tailored AI-generated explanations for any topic, "
            "add an API key by following the README instructions.")



def get_tutor_answer(question, class_name, subject, topic, history=None):
    api_key = os.getenv("GEMINI_API_KEY")

    if api_key:
        try:
            client = genai.Client(api_key=api_key)

            conversation = ""
            if history:
                for message in history[-10:]:
                    role = message.get("role", "")
                    content = message.get("content", "")

                    if role in ("user", "model") and isinstance(content, str):
                        speaker = "Student" if role == "user" else "Tutor"
                        conversation += f"{speaker}: {content}\n"

            prompt = (
                f"You are a patient school tutor for ICSE students in {class_name}. "
                f"Teach in clear, age-appropriate English. Subject: {subject}. "
                f"Topic: {topic or 'not specified'}. "
                "Answer accurately using a short definition, numbered steps, "
                "a simple example, and a one-line recap. Avoid advanced jargon. "
                "Use the previous conversation as the primary context for follow-up questions. "
"If the student says 'it', 'this', 'that', 'another example', or asks a short follow-up, "
"identify the exact concept from the previous messages before answering. "
"Do not switch to a different topic unless the student explicitly asks. "
"Do not introduce an unrelated concept.\n\n"
                f"Previous conversation:\n{conversation}\n"
                f"Student's latest question: {question}"
            )

            response = client.models.generate_content(
                model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
                contents=prompt
            )

            return response.text

        except Exception as exc:
            return (
                demo_answer(question, class_name, subject, topic)
                + f"\n\n(Gemini connection note: {str(exc)[:180]})"
            )

    return demo_answer(question, class_name, subject, topic)


@app.route("/")
def home():
    return render_template("index.html")
@app.route("/quiz")
def quiz():
    return render_template("quiz.html")


@app.route("/quiz/questions")
def quiz_questions():
    return render_template("quiz_questions.html")
@app.route("/weak-topics")
def weak_topics():
    return render_template("weak_topics.html")

@app.route("/api/ask", methods=["POST"])
def ask():
    data = request.get_json(silent=True) or {}
    question = (data.get("question") or "").strip()
    class_name = (data.get("class_name") or "Class 8").strip()
    subject = (data.get("subject") or "Science").strip()
    topic = (data.get("topic") or "").strip()

    history = data.get("history", [])
    if not isinstance(history, list):
        history = []

    if not question:
        return jsonify({"error": "Please enter a question first."}), 400

    answer = get_tutor_answer(question, class_name, subject, topic, history)

    return jsonify({
        "answer": answer,
        "mode": "AI" if os.getenv("GEMINI_API_KEY") else "Demo"
    })

@app.route("/api/progress", methods=["GET", "POST"])
def progress():
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        class_name = (data.get("class_name") or "Class 8").strip()
        subject = (data.get("subject") or "Science").strip()
        topic = (data.get("topic") or "").strip()
        status = (data.get("status") or "Needs practice").strip()
        if not topic:
            return jsonify({"error": "Topic is required."}), 400
        with get_db() as conn:
            conn.execute(
                "INSERT INTO topic_progress (class_name, subject, topic, status, updated_at) VALUES (?, ?, ?, ?, ?)",
                (class_name, subject, topic, status, datetime.now().strftime("%d %b %Y, %I:%M %p"))
            )
        return jsonify({"ok": True})
    with get_db() as conn:
        rows = conn.execute(
            "SELECT class_name, subject, topic, status, updated_at FROM topic_progress ORDER BY id DESC LIMIT 12"
        ).fetchall()
    return jsonify([dict(row) for row in rows])

@app.route("/api/quiz", methods=["POST"])
def generate_quiz():
    data = request.get_json(silent=True) or {}

    class_name = (data.get("class_name") or "Class 8").strip()
    subject = (data.get("subject") or "Science").strip()
    topic = (data.get("topic") or "General Science").strip()

    question_count = data.get("question_count", 5)

    if (
        isinstance(question_count, bool)
        or question_count not in [5, 10, 15, 20]
    ):
        return jsonify({
            "error": "Please select 5, 10, 15, or 20 questions."
        }), 400

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        return jsonify({
            "error": "Gemini API key is not configured."
        }), 500

    prompt = f"""
    Create exactly {question_count} multiple-choice quiz questions for an ICSE student.

    Class: {class_name}
    Subject: {subject}
    Topic: {topic}

    Requirements:
    - Keep the questions appropriate for the student's class.
    - Each question must have exactly 4 options.
    - Only one option must be correct.
    - Include the correct option's index, starting from 0.
    - Give a short, clear explanation of the correct answer.
    - Avoid duplicate questions.
    - Test understanding, not just memorisation.

    Return ONLY valid JSON in this exact format:
    {{
      "questions": [
        {{
          "question": "Question text",
          "options": ["Option A", "Option B", "Option C", "Option D"],
          "answer": 0,
          "explanation": "Explanation of the correct answer."
        }}
      ]
    }}
    """

    try:
        client = genai.Client(api_key=api_key)

        response = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
            contents=prompt
        )

        import json

        result_text = response.text.strip()
        result_text = result_text.replace("```json", "").replace("```", "").strip()

        result = json.loads(result_text)
        questions = result.get("questions", [])

        if len(questions) != question_count:
            raise ValueError(
                f"Gemini did not generate exactly {question_count} questions."
            )

        for question in questions:
            if (
                not isinstance(question.get("question"), str)
                or not isinstance(question.get("options"), list)
                or len(question["options"]) != 4
                or not isinstance(question.get("answer"), int)
                or isinstance(question.get("answer"), bool)
                or question["answer"] not in range(4)
                or not isinstance(question.get("explanation"), str)
            ):
                raise ValueError("Invalid quiz question format.")

        return jsonify({"questions": questions})

    except Exception as exc:
        print("Quiz generation error:", exc)
        return jsonify({
            "error": "Unable to generate the quiz right now. Please try again."
        }), 500


@app.route("/api/quiz-history", methods=["GET", "POST"])
def quiz_history():
    if request.method == "POST":
        data = request.get_json(silent=True) or {}

        class_name = (data.get("class_name") or "Class 8").strip()
        subject = (data.get("subject") or "Science").strip()
        topic = (data.get("topic") or "General Science").strip()

        total_questions = data.get("total_questions")
        score = data.get("score")
        mistakes = data.get("mistakes", [])

        # Validate quiz score
        if (
            not isinstance(total_questions, int)
            or isinstance(total_questions, bool)
            or total_questions not in [5, 10, 15, 20]
            or not isinstance(score, int)
            or isinstance(score, bool)
            or score < 0
            or score > total_questions
        ):
            return jsonify({"error": "Invalid quiz score."}), 400

        # Validate mistakes
        if not isinstance(mistakes, list):
            return jsonify({"error": "Invalid mistake data."}), 400

        if len(mistakes) > total_questions:
            return jsonify({"error": "Too many mistakes submitted."}), 400

        for mistake in mistakes:
            if not isinstance(mistake, dict):
                return jsonify({"error": "Invalid mistake data."}), 400

            required_fields = [
                "question",
                "selected_answer",
                "correct_answer",
                "explanation"
            ]

            if not all(
                isinstance(mistake.get(field), str)
                and mistake[field].strip()
                for field in required_fields
            ):
                return jsonify({"error": "Incomplete mistake data."}), 400

        completed_at = datetime.now().strftime("%d %b %Y, %I:%M %p")

        # Save quiz score and individual mistakes
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO quiz_history
                (class_name, subject, topic, total_questions, score, completed_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    class_name,
                    subject,
                    topic,
                    total_questions,
                    score,
                    completed_at
                )
            )

            for mistake in mistakes:
                conn.execute(
                    """
                    INSERT INTO quiz_mistakes
                    (class_name, subject, topic, question,
                     selected_answer, correct_answer, explanation, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        class_name,
                        subject,
                        topic,
                        mistake["question"],
                        mistake["selected_answer"],
                        mistake["correct_answer"],
                        mistake["explanation"],
                        completed_at
                    )
                )

        return jsonify({"ok": True})

    # Retrieve recent quiz history
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT class_name, subject, topic, total_questions, score, completed_at
            FROM quiz_history
            ORDER BY id DESC
            LIMIT 20
            """
        ).fetchall()

    return jsonify([dict(row) for row in rows])

@app.route("/api/quiz-stats", methods=["GET"])
def quiz_stats():
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT score, total_questions, completed_at
            FROM quiz_history
            """
        ).fetchall()

    total_quizzes = len(rows)

    if total_quizzes == 0:
        return jsonify({
            "total_quizzes": 0,
            "average_accuracy": 0,
            "best_score": 0,
            "active_days": 0
        })

    total_correct = sum(row["score"] for row in rows)
    total_questions = sum(row["total_questions"] for row in rows)

    average_accuracy = round(
        (total_correct / total_questions) * 100
    ) if total_questions else 0

    best_score = max(
        round((row["score"] / row["total_questions"]) * 100)
        for row in rows
        if row["total_questions"] > 0
    )

    active_dates = set()

    for row in rows:
        try:
            completed = datetime.strptime(
                row["completed_at"], "%d %b %Y, %I:%M %p"
            )
            active_dates.add(completed.date())
        except ValueError:
            continue

    return jsonify({
        "total_quizzes": total_quizzes,
        "average_accuracy": average_accuracy,
        "best_score": best_score,
        "active_days": len(active_dates)
    })


@app.route("/api/recommendations", methods=["GET"])
def recommendations():
    class_name = request.args.get("class_name", "Class 8").strip()

    # Retrieve quiz scores and mistakes for the selected class
    with get_db() as conn:
        quiz_rows = conn.execute(
            """
            SELECT subject, topic, score, total_questions, completed_at
            FROM quiz_history
            WHERE class_name = ?
            ORDER BY id DESC
            LIMIT 20
            """,
            (class_name,)
        ).fetchall()

        mistake_rows = conn.execute(
            """
            SELECT subject, topic, question,
                   selected_answer, correct_answer, explanation
            FROM quiz_mistakes
            WHERE class_name = ?
            ORDER BY id DESC
            LIMIT 30
            """,
            (class_name,)
        ).fetchall()

    if not quiz_rows:
        return jsonify({
            "recommendations": "Complete a quiz first to receive personalised learning recommendations."
        })

    quiz_data = [dict(row) for row in quiz_rows]
    mistake_data = [dict(row) for row in mistake_rows]

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        return jsonify({
            "error": "Gemini API key is not configured."
        }), 500

    prompt = f"""
You are an AI personalised learning assistant for an ICSE student.

Analyse the student's actual quiz performance and mistakes.

STUDENT'S CLASS:
{class_name}

RECENT QUIZ RESULTS:
{quiz_data}

RECORDED INCORRECT ANSWERS:
{mistake_data}

Generate clear, practical recommendations using these rules:

1. LOW PERFORMANCE:
If the student has low accuracy in a subject or topic,
recommend revising the specific recorded topic.

2. REPEATED MISTAKES:
If mistakes repeatedly occur in a topic,
recommend a simpler explanation and another practice quiz.

3. HIGH PERFORMANCE:
If the student consistently scores around 90% or higher
in a topic, recommend progressing to a new topic.
Do not invent the name of the next topic.

4. PERSONALISATION:
Use the actual quiz results and mistakes.
Do not invent student performance or weak topics.

5. FORMAT:
Write three short sections:
- Topics to Revise
- Practice Recommendations
- Progression Suggestions

Use simple language suitable for a school student.
If there is insufficient evidence for a recommendation,
clearly say so.
"""

    try:
        client = genai.Client(api_key=api_key)

        response = client.models.generate_content(
            model=os.getenv(
                "GEMINI_MODEL",
                "gemini-3.5-flash-lite"
            ),
            contents=prompt
        )

        return jsonify({
            "recommendations": response.text
        })

    except Exception as e:
        print("Recommendation error:", str(e))

        return jsonify({
            "error": "Could not generate recommendations right now. Please try again."
        }), 500

if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5001, debug=False)