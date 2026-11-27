# AI in Digital Learning — LearnMate AI

A Flask-based starter website for ICSE students from Class 1 to Class 10.

## Features in this first version
- Select Class 1–10 and a school subject
- Ask the tutor questions
- Simple demo explanations work without an API key
- Optional OpenAI API integration for dynamic AI answers
- Save weak topics in a local SQLite database
- Take a small practice quiz

## 1. Requirements
- Python 3.10 or newer
- VS Code (recommended)
- Internet connection for installing packages and optional AI API use

## 2. Run on Windows
Open this folder in VS Code. In Terminal, run:

```powershell
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

If `python` does not work, try `py` in place of `python`.

Open the address shown in the terminal, normally:
http://127.0.0.1:5000

## 3. Enable live AI answers (optional)
The project works in demo mode without an API key. For dynamic answers, you need an API key from an AI API provider. A ChatGPT subscription does not automatically include API credits.

In the VS Code terminal, set the key for the current terminal session:

```powershell
$env:OPENAI_API_KEY="your_api_key_here"
python app.py
```

Optionally set a model:

```powershell
$env:OPENAI_MODEL="gpt-4o-mini"
```

Keep the key private. Do not put it in `static/script.js`, HTML, screenshots, GitHub, or public files.

## Project structure

```text
ai_in_digital_learning/
├── app.py
├── requirements.txt
├── README.md
├── .env.example
├── learning.db          # created automatically when the app starts
├── templates/
│   └── index.html
└── static/
    ├── style.css
    └── script.js
```

## Important project limitations
This is a first working prototype, not a finished production learning platform. The first quiz is a starter quiz template, and the demo tutor uses a few example topics. Add curriculum-aligned ICSE content, user accounts, AI-generated quizzes, validation, accessibility testing, and deployment before presenting it as a complete product. AI answers can be incorrect, so students should verify important information with textbooks or teachers.
