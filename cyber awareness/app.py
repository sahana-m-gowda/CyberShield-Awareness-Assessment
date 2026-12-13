import copy
import json
import os
from datetime import datetime, timedelta, timezone
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
STORE_PATH = os.path.join(DATA_DIR, "store.json")

THREAT_CATEGORIES = [
    {"id": "phishing", "name": "Phishing & Email Scams", "icon": "fa-envelope-open-text", "color": "#38bdf8", "youtube": "https://www.youtube.com/results?search_query=phishing+email+scams+awareness+training"},
    {"id": "vishing", "name": "Vishing & Call Scams", "icon": "fa-phone-slash", "color": "#fb7185", "youtube": "https://www.youtube.com/results?search_query=vishing+phone+fraud+cybersecurity"},
    {"id": "qr_code", "name": "QR Code Scams (Quishing)", "icon": "fa-qrcode", "color": "#facc15", "youtube": "https://www.youtube.com/results?search_query=quishing+qr+code+scams+awareness"},
    {"id": "ransomware", "name": "Ransomware & Malware", "icon": "fa-biohazard", "color": "#f87171", "youtube": "https://www.youtube.com/results?search_query=ransomware+malware+protection+guide"},
    {"id": "social_eng", "name": "Social Engineering", "icon": "fa-user-ninja", "color": "#c084fc", "youtube": "https://www.youtube.com/results?search_query=social+engineering+attacks+examples"},
    {"id": "public_wifi", "name": "Public Wi-Fi & Network Security", "icon": "fa-wifi", "color": "#34d399", "youtube": "https://www.youtube.com/results?search_query=public+wifi+security+risks+vpn"},
    {"id": "passwords", "name": "Password Security & MFA", "icon": "fa-key", "color": "#22d3ee", "youtube": "https://www.youtube.com/results?search_query=password+security+mfa+multi+factor+authentication"},
    {"id": "ecommerce", "name": "E-Commerce & Payment Fraud", "icon": "fa-cart-shopping", "color": "#f97316", "youtube": "https://www.youtube.com/results?search_query=online+shopping+fraud+cyber+security"},
]

QUIZ_QUESTIONS = [
    {"id": 1, "category": "phishing", "question": "You get an email from 'Netflix Support' saying your billing failed and demanding you click a link to update card details immediately. What is the safest action?", "options": ["Click the link quickly so your subscription doesn't get canceled", "Reply to the email asking if it's legitimate", "Open a browser tab independently, log into Netflix directly, and check your account status", "Forward the email to your friends"], "correct": 2},
    {"id": 2, "category": "phishing", "question": "An email from your university administrator asks you to verify your password by clicking an attached form. Why is this suspicious?", "options": ["Administrators never ask for passwords via email or external forms", "The email font size is too small", "It was sent during working hours", "University servers only operate at night"], "correct": 0},
    {"id": 3, "category": "phishing", "question": "What does a typosquatted domain like 'g00gle.com' instead of 'google.com' signify?", "options": ["A high-speed server connection", "A malicious phishing domain designed to mimic the legitimate site", "An international spelling variation", "A secure government portal"], "correct": 1},
    {"id": 4, "category": "vishing", "question": "Someone calls claiming to be from your bank stating your account is blocked and asking for your ATM PIN. What should you do?", "options": ["Read out the PIN so they can unblock it", "Hang up immediately and call the official customer care number on your debit card", "Ask them to prove their identity by telling you your balance", "Keep them on the phone while you search for your wallet"], "correct": 1},
    {"id": 5, "category": "vishing", "question": "You receive a call from an unknown number where the caller uses an AI-cloned voice of your family member claiming an emergency. What is the best immediate response?", "options": ["Transfer money instantly using UPI", "Hang up and call your family member back on their known, verified personal number", "Ask the caller what your middle name is", "Record the audio and post it online"], "correct": 1},
    {"id": 6, "category": "qr_code", "question": "You find a QR sticker pasted over a restaurant parking meter payment station. When scanned, it opens an unverified payment site. What is this scam called?", "options": ["Quishing", "Bluesjacking", "Smishing", "Whaling"], "correct": 0},
    {"id": 7, "category": "qr_code", "question": "Before completing a payment after scanning a public QR code, what must you always verify?", "options": ["That the destination URL matches the official merchant domain", "That your phone battery is above 50%", "That you are scanning in bright sunlight", "That the QR code is printed in black and white"], "correct": 0},
    {"id": 8, "category": "ransomware", "question": "Your computer screen locks up, displaying a message that all your files are encrypted and demanding Bitcoin to unlock them. What malware has infected your PC?", "options": ["Adware", "Ransomware", "Spyware", "Keylogger"], "correct": 1},
    {"id": 9, "category": "ransomware", "question": "What is the single most effective defense against losing data permanently during a ransomware attack?", "options": ["Paying the ransom instantly", "Keeping regular offline or cloud backups (3-2-1 backup rule)", "Restarting your computer in Safe Mode", "Disconnecting your mouse"], "correct": 1},
    {"id": 10, "category": "ransomware", "question": "You download a free cracked version of a paid software game from an unverified forum and your computer starts acting sluggish. What kind of threat is this likely to be?", "options": ["Trojan Horse", "Firewall update", "System patch", "Diagnostic tool"], "correct": 0},
    {"id": 11, "category": "social_eng", "question": "A stranger in a formal suit walks close behind you as you swipe your RFID access card at your office lobby turnstile, entering without scanning their own card. What is this called?", "options": ["Tailgating (Piggybacking)", "Phishing", "Buffer Overflow", "Wardriving"], "correct": 0},
    {"id": 12, "category": "social_eng", "question": "Someone calls your office pretending to be the CEO demanding urgent wire transfers while instructing you to keep it secret. What psychological tactic are they using?", "options": ["Authority and Urgency pressure", "Relaxation therapy", "Peer review", "Logical reasoning"], "correct": 0},
    {"id": 13, "category": "social_eng", "question": "You find a USB flash drive labeled 'Salary Details 2026' left unattended in the parking lot. What should you do with it?", "options": ["Plug it into your laptop to see who owns it", "Hand it over to security or IT without plugging it in", "Format it and use it for storing movies", "Leave it on a coworker's desk"], "correct": 1},
    {"id": 14, "category": "public_wifi", "question": "You connect to an open, unencrypted Wi-Fi hotspot named 'Free Airport Wi-Fi' while traveling. What security risk should you be most concerned about?", "options": ["Packet sniffing and traffic interception by malicious actors", "Your camera resolution dropping", "Your screen brightness turning down", "Faster download speeds"], "correct": 0},
    {"id": 15, "category": "public_wifi", "question": "What tool can you use on public Wi-Fi to encrypt your internet traffic and protect your privacy?", "options": ["Virtual Private Network (VPN)", "Antivirus cleaner", "Screen protector", "Bluetooth toggle"], "correct": 0},
    {"id": 16, "category": "passwords", "question": "Which of the following is considered the strongest password choice?", "options": ["Password123", "Sahana2026", "Correct-Battery-Staple-Coffee-Tragic (long random passphrase)", "12345678"], "correct": 2},
    {"id": 17, "category": "passwords", "question": "What is Multi-Factor Authentication (MFA)?", "options": ["Using the same password on two different websites", "Requiring two or more verification methods (e.g., password + authenticator app code)", "Changing your password twice a year", "Logging in using two different web browsers"], "correct": 1},
    {"id": 18, "category": "passwords", "question": "Why are SMS-based One-Time Passcodes (OTPs) less secure than authenticator apps or hardware keys?", "options": ["SMS messages can be intercepted via SIM-swapping or telecom vulnerabilities", "SMS codes are too long to type", "SMS codes expire too fast", "SMS requires internet connection"], "correct": 0},
    {"id": 19, "category": "passwords", "question": "What is the primary benefit of using a reputable Password Manager?", "options": ["It allows you to use '123456' safely everywhere", "It generates and securely stores unique, complex passwords for every site you visit", "It automatically pays your monthly bills", "It hides your browsing history"], "correct": 1},
    {"id": 20, "category": "ecommerce", "question": "You see an online ad selling branded noise-canceling headphones for 95% off on an unknown website. What is the most likely outcome?", "options": ["An amazing bargain", "A fraudulent store that steals your credit card info and never ships the product", "A wholesale factory liquidation", "A free promotional giveaway"], "correct": 1},
    {"id": 21, "category": "ecommerce", "question": "When shopping online on unfamiliar sites, which payment option provides the best consumer fraud protection and chargeback rights?", "options": ["Direct bank wire transfer", "Cryptocurrency", "Credit card or secure payment gateway with buyer protection", "Cash in an envelope"], "correct": 2},
    {"id": 22, "category": "ecommerce", "question": "What is 'Formjacking' on e-commerce checkout pages?", "options": ["Stealing physical credit cards from mailboxes", "Malicious scripts injected into checkout pages to steal card details as you type", "Canceling shopping carts automatically", "Charging double currency conversion fees"], "correct": 1},
    {"id": 23, "category": "ecommerce", "question": "A marketplace seller asks you to cancel your order and pay directly via gift cards on WhatsApp. What should you do?", "options": ["Do it to save on platform taxes", "Refuse and report the seller; off-platform payments eliminate all buyer protection", "Send half the amount now and half later", "Share your banking password"], "correct": 1},
    {"id": 24, "category": "ecommerce", "question": "What is a Virtual Credit Card number used for online shopping?", "options": ["A temporary disposable card number linked to your real account that protects your primary card details", "A credit card used only in video games", "A fake card number used to bypass payments", "A card that works without internet"], "correct": 0},
    {"id": 25, "category": "phishing", "question": "What is 'Spear Phishing'?", "options": ["A broad phishing email sent to millions of random addresses", "A highly targeted phishing attack customized with specific details about an individual or organization", "Fishing with a spear in cyber lakes", "An automated virus scan"], "correct": 1},
    {"id": 26, "category": "passwords", "question": "What is 'Credential Stuffing'?", "options": ["Filling your wallet with membership cards", "Automated bot attacks testing stolen username/password pairs across multiple unrelated websites", "Writing passwords on sticky notes", "Creating backup email accounts"], "correct": 1},
    {"id": 27, "category": "ransomware", "question": "What does the term 'Zero-Day Vulnerability' mean?", "options": ["A software bug that has been public for zero days and has no official patch available yet", "A computer that runs for zero days before crashing", "An antivirus update released at midnight", "A password that expires immediately"], "correct": 0},
    {"id": 28, "category": "social_eng", "question": "What is 'Pretexting' in social engineering?", "options": ["Sending text messages before making phone calls", "Fabricating a scenario or fake identity to manipulate a victim into releasing confidential data", "Testing website text alignment", "Proofreading emails before sending"], "correct": 1},
    {"id": 29, "category": "public_wifi", "question": "What is an 'Evil Twin' Wi-Fi access point?", "options": ["A dual-band router", "A rogue wireless hotspot set up by an attacker to mimic a legitimate public network and capture traffic", "A backup home router", "A high-speed fiber connection"], "correct": 1},
    {"id": 30, "category": "ecommerce", "question": "You receive an unexpected SMS saying your package delivery failed and asking you to click a link to pay a small redelivery fee. What should you do?", "options": ["Pay the small fee immediately so your package arrives", "Ignore the SMS and check the official courier app or tracking number directly", "Reply with your home address", "Call the number back to argue"], "correct": 1},
]

INITIAL_RVU_STUDENTS = [
    {"id": "RVU2026MCA01", "name": "Sahana M", "course": "MCA", "score": 27, "daysAgo": 4},
    {"id": "RVU2026CSE02", "name": "Aarav Sharma", "course": "BTech CSE", "score": 25, "daysAgo": 4},
    {"id": "RVU2026BCA03", "name": "Priya Nair", "course": "BCA", "score": 22, "daysAgo": 4},
    {"id": "RVU2026ECE04", "name": "Rohan Verma", "course": "BTech ECE", "score": 19, "daysAgo": 3},
    {"id": "RVU2026ISE05", "name": "Ananya Rao", "course": "BTech ISE", "score": 28, "daysAgo": 3},
    {"id": "RVU2026BBA06", "name": "Karthik Gowda", "course": "BBA", "score": 15, "daysAgo": 3},
    {"id": "RVU2026MCA07", "name": "Sneha Kulkarni", "course": "MCA", "score": 24, "daysAgo": 3},
    {"id": "RVU2026AIML08", "name": "Vikram Aditya", "course": "BTech AI & ML", "score": 26, "daysAgo": 3},
    {"id": "RVU2026BCOM09", "name": "Meghana Hegde", "course": "BCom", "score": 14, "daysAgo": 2},
    {"id": "RVU2026BCA10", "name": "Nikhil Shetty", "course": "BCA", "score": 21, "daysAgo": 2},
    {"id": "RVU2026CSE11", "name": "Divya Menon", "course": "BTech CSE", "score": 29, "daysAgo": 2},
    {"id": "RVU2026DS12", "name": "Pranav Joshi", "course": "BSc Data Science", "score": 23, "daysAgo": 2},
    {"id": "RVU2026ECE13", "name": "Keerthana S", "course": "BTech ECE", "score": 18, "daysAgo": 2},
    {"id": "RVU2026MBA14", "name": "Siddharth Malhotra", "course": "MBA", "score": 20, "daysAgo": 2},
    {"id": "RVU2026MCA15", "name": "Varsha Bhat", "course": "MCA", "score": 25, "daysAgo": 2},
    {"id": "RVU2026CSE16", "name": "Rahul Deshmukh", "course": "BTech CSE", "score": 16, "daysAgo": 1},
    {"id": "RVU2026BCA17", "name": "Pooja Patil", "course": "BCA", "score": 24, "daysAgo": 1},
    {"id": "RVU2026AIML18", "name": "Harsha Vardhan", "course": "BTech AI & ML", "score": 27, "daysAgo": 1},
    {"id": "RVU2026ISE19", "name": "Nandini Murthy", "course": "BTech ISE", "score": 22, "daysAgo": 1},
    {"id": "RVU2026BBA20", "name": "Abhishek Jain", "course": "BBA", "score": 13, "daysAgo": 1},
    {"id": "RVU2026DS21", "name": "Shreya Iyer", "course": "BSc Data Science", "score": 26, "daysAgo": 1},
    {"id": "RVU2026MCA22", "name": "Chetan Kumar", "course": "MCA", "score": 20, "daysAgo": 1},
    {"id": "RVU2026CSE23", "name": "Aishwarya Shenoy", "course": "BTech CSE", "score": 28, "daysAgo": 1},
    {"id": "RVU2026ECE24", "name": "Manoj Naidu", "course": "BTech ECE", "score": 17, "daysAgo": 1},
    {"id": "RVU2026BCA25", "name": "Kavya Reddy", "course": "BCA", "score": 23, "daysAgo": 0},
    {"id": "RVU2026CYB26", "name": "Darshan Raj", "course": "BTech Cyber Security", "score": 30, "daysAgo": 0},
    {"id": "RVU2026BCOM27", "name": "Tanvi Agarwal", "course": "BCom", "score": 16, "daysAgo": 0},
    {"id": "RVU2026ISE28", "name": "Suresh Babu", "course": "BTech ISE", "score": 21, "daysAgo": 0},
    {"id": "RVU2026MBA29", "name": "Deepika Pillai", "course": "MBA", "score": 19, "daysAgo": 0},
    {"id": "RVU2026MCA30", "name": "Gautam Pai", "course": "MCA", "score": 25, "daysAgo": 0},
]

ADMIN_PASSCODE = "admin123"


def generate_realistic_domain_scores(total_score: int, seed: int) -> dict:
    totals = {
        "phishing": 4,
        "vishing": 2,
        "qr_code": 2,
        "ransomware": 4,
        "social_eng": 4,
        "public_wifi": 3,
        "passwords": 5,
        "ecommerce": 6,
    }
    cat_keys = list(totals.keys())
    corrects = {k: 0 for k in cat_keys}

    remaining = total_score
    pointer = seed % len(cat_keys)
    guard = 0

    while remaining > 0 and guard < 200:
        key = cat_keys[pointer % len(cat_keys)]
        if corrects[key] < totals[key]:
            corrects[key] += 1
            remaining -= 1
        pointer += 1
        guard += 1

    return {k: {"correct": corrects[k], "total": totals[k]} for k in cat_keys}


def build_cohort_dataset() -> list:
    now = datetime.now(timezone.utc)
    dataset = []
    for idx, item in enumerate(INITIAL_RVU_STUDENTS):
        pct = round((item["score"] / 30) * 100)
        sub_date = (now - timedelta(days=item["daysAgo"])).replace(
            hour=9 + (idx % 8),
            minute=(idx * 7) % 60,
            second=0,
            microsecond=0,
        )
        iso_ts = sub_date.isoformat()
        dataset.append({
            "id": item["id"],
            "name": item["name"],
            "course": item["course"],
            "attempt": {
                "totalScore": item["score"],
                "maxScore": 30,
                "percentage": pct,
                "domainScores": generate_realistic_domain_scores(item["score"], idx),
                "timestamp": iso_ts,
            },
            "createdAt": iso_ts,
        })
    return dataset


def read_store() -> dict:
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(STORE_PATH):
        store = {"students": build_cohort_dataset()}
        write_store(store)
        return store

    with open(STORE_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    if not data.get("students"):
        data = {"students": build_cohort_dataset()}
        write_store(data)

    return data


def write_store(store: dict) -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(STORE_PATH, "w", encoding="utf-8") as f:
        json.dump(store, f, indent=2, ensure_ascii=False)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/bootstrap", methods=["GET"])
def api_bootstrap():
    store = read_store()
    # Send questions without exposing answer keys to the client
    safe_questions = [
        {
            "id": q["id"],
            "category": q["category"],
            "question": q["question"],
            "options": copy.deepcopy(q["options"]),
        }
        for q in QUIZ_QUESTIONS
    ]
    return jsonify({
        "categories": THREAT_CATEGORIES,
        "questions": safe_questions,
        "students": store["students"],
    })


@app.route("/api/login/student", methods=["POST"])
def api_student_login():
    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()
    student_id = (payload.get("id") or "").strip().upper()
    course = (payload.get("course") or "").strip()

    if not student_id.startswith("RVU") or len(student_id) < 4:
        return jsonify({"error": 'Student ID must start with "RVU" (e.g., RVU2026MCA01).'}), 400
    if not name or not course:
        return jsonify({"error": "Name and course are required."}), 400

    store = read_store()
    existing = next((s for s in store["students"] if s["id"] == student_id), None)

    if existing is None:
        existing = {
            "id": student_id,
            "name": name,
            "course": course,
            "attempt": None,
            "createdAt": datetime.now(timezone.utc).isoformat(),
        }
        store["students"].append(existing)
    else:
        existing["name"] = name
        existing["course"] = course

    write_store(store)
    return jsonify({"student": existing})


@app.route("/api/login/admin", methods=["POST"])
def api_admin_login():
    payload = request.get_json(silent=True) or {}
    passcode = payload.get("passcode") or ""
    if passcode != ADMIN_PASSCODE:
        return jsonify({"error": "Invalid admin passcode."}), 401

    store = read_store()
    return jsonify({
        "admin": {"role": "admin", "id": "ADMIN-01", "name": "System Admin"},
        "students": store["students"],
    })


@app.route("/api/quiz/submit", methods=["POST"])
def api_submit_quiz():
    payload = request.get_json(silent=True) or {}
    student_id = (payload.get("studentId") or "").strip().upper()
    answers = payload.get("answers") or {}

    store = read_store()
    student = next((s for s in store["students"] if s["id"] == student_id), None)
    if student is None:
        return jsonify({"error": "Student record not found."}), 404

    total_correct = 0
    domain_scores = {c["id"]: {"correct": 0, "total": 0} for c in THREAT_CATEGORIES}

    for q in QUIZ_QUESTIONS:
        cat = q["category"]
        domain_scores[cat]["total"] += 1
        chosen = answers.get(str(q["id"]))
        if chosen is None:
            chosen = answers.get(q["id"])
        if chosen == q["correct"]:
            total_correct += 1
            domain_scores[cat]["correct"] += 1

    max_score = len(QUIZ_QUESTIONS)
    attempt_data = {
        "totalScore": total_correct,
        "maxScore": max_score,
        "percentage": round((total_correct / max_score) * 100),
        "domainScores": domain_scores,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    student["attempt"] = attempt_data
    write_store(store)
    return jsonify({"student": student, "students": store["students"]})


@app.route("/api/students", methods=["GET"])
def api_get_students():
    store = read_store()
    return jsonify({"students": store["students"]})


@app.route("/api/students/<student_id>", methods=["DELETE"])
def api_delete_student(student_id):
    target_id = student_id.strip().upper()
    store = read_store()
    store["students"] = [s for s in store["students"] if s["id"] != target_id]
    write_store(store)
    return jsonify({"students": store["students"]})


@app.route("/api/students/reset", methods=["POST"])
def api_reset_students():
    store = {"students": build_cohort_dataset()}
    write_store(store)
    return jsonify({"students": store["students"]})


if __name__ == "__main__":
    read_store()
    app.run(debug=True, port=5000)