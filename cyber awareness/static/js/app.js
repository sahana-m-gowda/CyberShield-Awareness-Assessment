/* TECH PARTICLE NETWORK BACKGROUND */
(function initParticleNetwork() {
    const canvas = document.getElementById('particleCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width, height, particles;

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    function createParticles() {
        const count = Math.min(Math.floor((width * height) / 14000), 90);
        particles = [];
        for (let i = 0; i < count; i++) {
            particles.push({
                x: Math.random() * width,
                y: Math.random() * height,
                vx: (Math.random() - 0.5) * 0.45,
                vy: (Math.random() - 0.5) * 0.45,
                r: Math.random() * 1.8 + 0.8
            });
        }
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;

            if (p.x < 0 || p.x > width) p.vx *= -1;
            if (p.y < 0 || p.y > height) p.vy *= -1;

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
            ctx.fill();

            for (let j = i + 1; j < particles.length; j++) {
                const p2 = particles[j];
                const dx = p.x - p2.x;
                const dy = p.y - p2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 130) {
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.strokeStyle = `rgba(56, 189, 248, ${0.15 * (1 - dist / 130)})`;
                    ctx.lineWidth = 0.8;
                    ctx.stroke();
                }
            }
        }
        requestAnimationFrame(draw);
    }

    window.addEventListener('resize', () => { resize(); createParticles(); });
    resize();
    createParticles();
    draw();
})();

/* MAIN APPLICATION LOGIC */
class CyberQuizApp {
    constructor() {
        this.categories = [];
        this.questions = [];
        this.students = [];
        this.currentUser = null;
        this.selectedAdminStudentId = null;
        this.currentQuestionIndex = 0;
        this.currentAnswers = {};
        this.timerInterval = null;
        this.timeLeft = 30;
        this.studentChartInstance = null;
        this.adminCohortChartInstance = null;
        this.adminGrowthChartInstance = null;
        this.adminSelectedStudentChartInstance = null;
    }

    async init() {
        try {
            const res = await fetch('/api/bootstrap');
            const data = await res.json();
            this.categories = data.categories || [];
            this.questions = data.questions || [];
            this.students = data.students || [];
        } catch (err) {
            console.error('Failed to initialize CyberShield data from server:', err);
        }
    }

    switchLoginTab(role) {
        const tabStudent = document.getElementById('tabStudent');
        const tabAdmin = document.getElementById('tabAdmin');
        const formStudent = document.getElementById('studentAuthForm');
        const formAdmin = document.getElementById('adminAuthForm');

        if (role === 'student') {
            tabStudent.className = "py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 shadow-md";
            tabAdmin.className = "py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all text-slate-400 hover:text-white";
            formStudent.classList.remove('hidden');
            formAdmin.classList.add('hidden');
        } else {
            tabAdmin.className = "py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all bg-gradient-to-r from-indigo-500 to-blue-600 text-white shadow-md";
            tabStudent.className = "py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all text-slate-400 hover:text-white";
            formAdmin.classList.remove('hidden');
            formStudent.classList.add('hidden');
        }
    }

    navigateTo(viewId) {
        ['viewWelcome', 'viewQuiz', 'viewResults', 'viewAdmin'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        });

        const target = document.getElementById(viewId);
        if (target) target.classList.remove('hidden');

        const navUser = document.getElementById('userNavInfo');
        if (this.currentUser) {
            navUser.classList.remove('hidden');
            document.getElementById('navUserName').innerText = this.currentUser.name;
            document.getElementById('navUserRole').innerText = this.currentUser.role === 'admin'
                ? 'ADMINISTRATOR'
                : `${this.currentUser.id} • ${this.currentUser.course}`;
        } else {
            navUser.classList.add('hidden');
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    async handleStudentLogin(e) {
        e.preventDefault();
        const name = document.getElementById('studentName').value.trim();
        const idInput = document.getElementById('studentId').value.trim().toUpperCase();
        const course = document.getElementById('studentCourse').value.trim();
        const idError = document.getElementById('idErrorMsg');

        if (!idInput.startsWith('RVU') || idInput.length < 4) {
            idError.classList.remove('hidden');
            return;
        }
        idError.classList.add('hidden');

        if (!name || !course) return;

        try {
            const res = await fetch('/api/login/student', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, id: idInput, course })
            });
            const data = await res.json();
            if (!res.ok) {
                idError.classList.remove('hidden');
                return;
            }

            const existing = data.student;
            const idx = this.students.findIndex(s => s.id === existing.id);
            if (idx >= 0) {
                this.students[idx] = existing;
            } else {
                this.students.push(existing);
            }

            this.currentUser = {
                role: 'student',
                id: existing.id,
                name: existing.name,
                course: existing.course
            };

            if (existing.attempt) {
                this.renderResults();
                this.navigateTo('viewResults');
            } else {
                this.startQuiz();
            }
        } catch (err) {
            alert('Unable to connect to server.');
        }
    }

    async handleAdminLogin(e) {
        e.preventDefault();
        const pass = document.getElementById('adminPasscode').value;
        try {
            const res = await fetch('/api/login/admin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ passcode: pass })
            });
            const data = await res.json();
            if (!res.ok) {
                alert(data.error || 'Invalid admin passcode.');
                return;
            }

            this.students = data.students || [];
            this.currentUser = data.admin;
            this.selectedAdminStudentId = null;
            this.renderAdminDashboard();
            this.navigateTo('viewAdmin');
        } catch (err) {
            alert('Unable to connect to server.');
        }
    }

    logout() {
        this.currentUser = null;
        this.selectedAdminStudentId = null;
        clearInterval(this.timerInterval);
        document.getElementById('studentAuthForm').reset();
        document.getElementById('adminAuthForm').reset();
        document.getElementById('idErrorMsg').classList.add('hidden');
        this.navigateTo('viewWelcome');
    }

    startQuiz() {
        this.currentQuestionIndex = 0;
        this.currentAnswers = {};
        this.renderQuestion();
        this.navigateTo('viewQuiz');
    }

    renderQuestion() {
        clearInterval(this.timerInterval);
        this.timeLeft = 30;
        document.getElementById('questionTimer').innerText = `${this.timeLeft}s`;

        this.timerInterval = setInterval(() => {
            this.timeLeft--;
            document.getElementById('questionTimer').innerText = `${this.timeLeft}s`;
            if (this.timeLeft <= 0) {
                clearInterval(this.timerInterval);
                this.autoAdvanceTimer();
            }
        }, 1000);

        const q = this.questions[this.currentQuestionIndex];
        const category = this.categories.find(c => c.id === q.category);
        const total = this.questions.length;

        document.getElementById('quizProgressText').innerText = `${this.currentQuestionIndex + 1} / ${total}`;
        document.getElementById('quizProgressBar').style.width = `${((this.currentQuestionIndex + 1) / total) * 100}%`;
        document.getElementById('questionNumberIndicator').innerText = `Question ${this.currentQuestionIndex + 1} of ${total}`;
        document.getElementById('questionCategoryTag').innerHTML = `<i class="fa-solid ${category.icon} text-cyan-400"></i> ${category.name}`;
        document.getElementById('questionText').innerText = q.question;

        const container = document.getElementById('optionsContainer');
        container.innerHTML = '';

        q.options.forEach((optText, idx) => {
            const isSelected = this.currentAnswers[q.id] === idx;
            const optionBtn = document.createElement('button');
            optionBtn.type = 'button';
            optionBtn.className = `w-full text-left p-4 rounded-xl border transition-all flex items-start gap-3.5 text-sm font-medium ${
                isSelected
                    ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-md shadow-cyan-500/10'
                    : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800/80 text-slate-200'
            }`;
            optionBtn.onclick = () => this.selectOption(q.id, idx);
            optionBtn.innerHTML = `
                <div class="h-6 w-6 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-mono font-bold ${
                    isSelected ? 'bg-cyan-400 border-cyan-300 text-slate-950' : 'border-slate-700 text-slate-400 bg-slate-800'
                }">
                    ${String.fromCharCode(65 + idx)}
                </div>
                <div class="flex-grow leading-relaxed">${optText}</div>
            `;
            container.appendChild(optionBtn);
        });

        document.getElementById('btnPrevQuestion').disabled = (this.currentQuestionIndex === 0);

        const nextBtn = document.getElementById('btnNextQuestion');
        if (this.currentQuestionIndex === total - 1) {
            nextBtn.innerHTML = `Submit Assessment <i class="fa-solid fa-check ml-1"></i>`;
            nextBtn.className = "px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 text-sm font-extrabold tracking-wide shadow-lg shadow-emerald-500/25 transition-all flex items-center gap-1.5";
        } else {
            nextBtn.innerHTML = `Next Question <i class="fa-solid fa-chevron-right ml-1"></i>`;
            nextBtn.className = "px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 text-sm font-extrabold tracking-wide shadow-lg shadow-cyan-500/20 transition-all flex items-center gap-1.5";
        }
    }

    selectOption(questionId, optionIndex) {
        this.currentAnswers[questionId] = optionIndex;
        this.renderQuestion();
    }

    autoAdvanceTimer() {
        if (this.currentQuestionIndex < this.questions.length - 1) {
            this.currentQuestionIndex++;
            this.renderQuestion();
        } else {
            this.submitQuiz();
        }
    }

    nextQuestion() {
        clearInterval(this.timerInterval);
        const currentQ = this.questions[this.currentQuestionIndex];
        if (this.currentAnswers[currentQ.id] === undefined) {
            this.currentAnswers[currentQ.id] = -1;
        }

        if (this.currentQuestionIndex < this.questions.length - 1) {
            this.currentQuestionIndex++;
            this.renderQuestion();
        } else {
            this.submitQuiz();
        }
    }

    prevQuestion() {
        if (this.currentQuestionIndex > 0) {
            clearInterval(this.timerInterval);
            this.currentQuestionIndex--;
            this.renderQuestion();
        }
    }

    async submitQuiz() {
        clearInterval(this.timerInterval);
        try {
            const res = await fetch('/api/quiz/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentId: this.currentUser.id,
                    answers: this.currentAnswers
                })
            });
            const data = await res.json();
            if (res.ok && data.students) {
                this.students = data.students;
            }
            this.renderResults();
            this.navigateTo('viewResults');
        } catch (err) {
            alert('Failed to submit assessment to server.');
        }
    }

    renderResults() {
        const student = this.students.find(s => s.id === this.currentUser.id);
        if (!student || !student.attempt) return;

        const att = student.attempt;
        document.getElementById('resultStudentTag').innerText = `${student.name} (${student.id} • ${student.course})`;
        document.getElementById('attempt1TotalScore').innerText = `${att.totalScore} / ${att.maxScore}`;
        document.getElementById('attempt1Percentage').innerText = `${att.percentage}%`;

        const certBanner = document.getElementById('certificateBanner');
        if (att.percentage >= 60) {
            certBanner.classList.remove('hidden');
        } else {
            certBanner.classList.add('hidden');
        }

        const weakFieldsContainer = document.getElementById('weakFieldsContainer');
        weakFieldsContainer.innerHTML = '';
        let hasWeaknesses = false;

        this.categories.forEach(cat => {
            const scoreData = att.domainScores[cat.id];
            if (!scoreData || scoreData.total === 0) return;
            const catPct = Math.round((scoreData.correct / scoreData.total) * 100);

            if (catPct < 60) {
                hasWeaknesses = true;
                const card = document.createElement('div');
                card.className = "bg-slate-900/90 border border-rose-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4";
                card.innerHTML = `
                    <div class="space-y-1">
                        <div class="flex items-center gap-2">
                            <span class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px] font-bold font-mono uppercase">Vulnerable (${catPct}%)</span>
                            <h4 class="text-sm font-bold text-white flex items-center gap-1.5">
                                <i class="fa-solid ${cat.icon} text-cyan-400"></i> ${cat.name}
                            </h4>
                        </div>
                        <p class="text-xs text-slate-400">Score: ${scoreData.correct}/${scoreData.total} correct. Review recommended.</p>
                    </div>
                    <a href="${cat.youtube}" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 text-xs font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap">
                        <i class="fa-brands fa-youtube text-rose-500 text-sm"></i> Watch Tutorial <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                    </a>
                `;
                weakFieldsContainer.appendChild(card);
            }
        });

        if (!hasWeaknesses) {
            weakFieldsContainer.innerHTML = `
                <div class="bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-6 text-center space-y-2">
                    <i class="fa-solid fa-shield-check text-3xl text-emerald-400"></i>
                    <h4 class="text-base font-bold text-white">Exceptional Cybersecurity Awareness!</h4>
                    <p class="text-xs text-slate-300 max-w-md mx-auto">You scored 60% or above across all threat vectors.</p>
                </div>
            `;
        }

        this.renderStudentChart(att.domainScores);
    }

    renderStudentChart(domainScores) {
        const ctx = document.getElementById('studentDomainChart').getContext('2d');
        if (this.studentChartInstance) this.studentChartInstance.destroy();

        const labels = this.categories.map(c => c.name);
        const scores = this.categories.map(c => {
            const d = domainScores[c.id];
            return d && d.total > 0 ? Math.round((d.correct / d.total) * 100) : 0;
        });
        const bgColors = scores.map(s => s < 60 ? 'rgba(251, 113, 133, 0.8)' : 'rgba(52, 211, 153, 0.8)');

        this.studentChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{ label: 'Domain Accuracy %', data: scores, backgroundColor: bgColors, borderRadius: 6 }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { max: 100, min: 0, ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
                    y: { ticks: { color: '#ffffff', font: { size: 10 } }, grid: { display: false } }
                }
            }
        });
    }

    startRetest() {
        this.startQuiz();
    }

    populateCertificateModal(student) {
        if (!student || !student.attempt) return;
        document.getElementById('certStudentName').innerText = student.name;
        document.getElementById('certStudentMeta').innerText = `Student ID: ${student.id} • Course: ${student.course}`;

        const dateObj = new Date(student.attempt.timestamp);
        document.getElementById('certDate').innerText = dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        document.getElementById('certificateModal').classList.remove('hidden');
    }

    openCertificateModal() {
        const student = this.students.find(s => s.id === this.currentUser.id);
        if (!student || !student.attempt) return;
        this.populateCertificateModal(student);
    }

    openStudentCertificateById(studentId) {
        const student = this.students.find(s => s.id === studentId);
        if (!student || !student.attempt || student.attempt.percentage < 60) {
            alert("This student has not earned a certificate yet (requires 60% or higher).");
            return;
        }
        this.populateCertificateModal(student);
    }

    closeCertificateModal() {
        document.getElementById('certificateModal').classList.add('hidden');
    }

    selectStudentForInspector(studentId) {
        this.selectedAdminStudentId = studentId;
        this.renderSelectedStudentInspector();
        this.renderAdminDashboard();
        const inspectorEl = document.getElementById('selectedStudentInspector');
        if (inspectorEl) {
            inspectorEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }

    clearSelectedStudent() {
        this.selectedAdminStudentId = null;
        document.getElementById('selectedStudentInspector').classList.add('hidden');
        if (this.adminSelectedStudentChartInstance) {
            this.adminSelectedStudentChartInstance.destroy();
            this.adminSelectedStudentChartInstance = null;
        }
        this.renderAdminDashboard();
    }

    renderSelectedStudentInspector() {
        const inspectorEl = document.getElementById('selectedStudentInspector');
        if (!this.selectedAdminStudentId) {
            inspectorEl.classList.add('hidden');
            return;
        }

        const student = this.students.find(s => s.id === this.selectedAdminStudentId);
        if (!student) {
            inspectorEl.classList.add('hidden');
            return;
        }

        inspectorEl.classList.remove('hidden');
        document.getElementById('inspectorStudentName').innerText = student.name;
        document.getElementById('inspectorStudentMeta').innerText = `ID: ${student.id} • Branch / Course: ${student.course || '--'}`;

        const certBtn = document.getElementById('btnInspectorCertificate');
        certBtn.dataset.studentId = student.id;

        const domainListEl = document.getElementById('inspectorDomainList');
        domainListEl.innerHTML = '';

        if (!student.attempt) {
            document.getElementById('inspectorStudentSummary').innerText = "Assessment status: Not taken yet.";
            certBtn.classList.add('hidden');
            domainListEl.innerHTML = `<div class="col-span-full text-xs text-slate-400 p-4 rounded-xl bg-slate-900/80 border border-slate-800">No domain scores recorded yet for this student.</div>`;
            if (this.adminSelectedStudentChartInstance) {
                this.adminSelectedStudentChartInstance.destroy();
                this.adminSelectedStudentChartInstance = null;
            }
            return;
        }

        const att = student.attempt;
        const statusLabel = att.percentage >= 60 ? "Certified (Passed)" : "Not Qualified (<60%)";
        document.getElementById('inspectorStudentSummary').innerText = `Score: ${att.totalScore}/${att.maxScore} • Accuracy: ${att.percentage}% • Status: ${statusLabel}`;

        if (att.percentage >= 60) {
            certBtn.classList.remove('hidden');
        } else {
            certBtn.classList.add('hidden');
        }

        const labels = [];
        const percentages = [];
        const barColors = [];

        this.categories.forEach(cat => {
            const d = att.domainScores[cat.id] || { correct: 0, total: 0 };
            const pct = d.total > 0 ? Math.round((d.correct / d.total) * 100) : 0;
            const isPassed = pct >= 60;

            labels.push(cat.name);
            percentages.push(pct);
            barColors.push(isPassed ? 'rgba(52, 211, 153, 0.85)' : 'rgba(251, 113, 133, 0.85)');

            const item = document.createElement('div');
            item.className = `p-3 rounded-xl border ${isPassed ? 'bg-slate-900/90 border-emerald-500/25' : 'bg-slate-900/90 border-rose-500/25'}`;
            item.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-bold text-white truncate">${cat.name}</span>
                    <span class="text-[11px] font-mono font-bold ${isPassed ? 'text-emerald-400' : 'text-rose-400'}">${pct}%</span>
                </div>
                <span class="text-[10px] text-slate-400 font-mono">${d.correct}/${d.total} questions correct</span>
            `;
            domainListEl.appendChild(item);
        });

        const ctx = document.getElementById('adminSelectedStudentChart').getContext('2d');
        if (this.adminSelectedStudentChartInstance) this.adminSelectedStudentChartInstance.destroy();

        this.adminSelectedStudentChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: `${student.name} Domain Accuracy (%)`,
                    data: percentages,
                    backgroundColor: barColors,
                    borderRadius: 6
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { max: 100, min: 0, ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.06)' } },
                    y: { ticks: { color: '#ffffff', font: { size: 10 } }, grid: { display: false } }
                }
            }
        });
    }

    copyShareLink() {
        const shareUrl = window.location.origin + "/";
        const btn = document.getElementById('btnCopyLink');
        const originalHTML = `<i class="fa-solid fa-download"></i> Download Link`;

        const showCopiedState = () => {
            if (!btn) return;
            btn.innerHTML = `<i class="fa-solid fa-check"></i> Link Copied!`;
            btn.classList.add('bg-emerald-500/20', 'text-emerald-300', 'border-emerald-500/40');
            setTimeout(() => {
                btn.innerHTML = originalHTML;
                btn.classList.remove('bg-emerald-500/20', 'text-emerald-300', 'border-emerald-500/40');
            }, 2500);
        };

        const fallbackCopy = () => {
            const tempInput = document.createElement('textarea');
            tempInput.value = shareUrl;
            tempInput.setAttribute('readonly', '');
            tempInput.style.position = 'absolute';
            tempInput.style.left = '-9999px';
            document.body.appendChild(tempInput);
            tempInput.select();
            document.execCommand('copy');
            document.body.removeChild(tempInput);
            showCopiedState();
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(shareUrl).then(showCopiedState).catch(fallbackCopy);
        } else {
            fallbackCopy();
        }
    }

    exportToExcel() {
        const students = this.students || [];

        if (students.length === 0) {
            alert("No student records available to export.");
            return;
        }

        const headers = ["S.No", "Student Name", "Student ID", "Branch / Course", "Score", "Max Score", "Accuracy (%)", "Certificate Status", "Submission Date"];
        const rows = students.map((s, idx) => {
            const score = s.attempt ? s.attempt.totalScore : "N/A";
            const max = s.attempt ? s.attempt.maxScore : 30;
            const acc = s.attempt ? `${s.attempt.percentage}%` : "N/A";
            const cert = s.attempt ? (s.attempt.percentage >= 60 ? "Issued" : "Not Qualified (<60%)") : "Pending";
            const date = s.attempt ? new Date(s.attempt.timestamp).toLocaleString() : "N/A";
            return [
                idx + 1,
                `"${s.name}"`,
                `"${s.id}"`,
                `"${s.course || 'N/A'}"`,
                score,
                max,
                `"${acc}"`,
                `"${cert}"`,
                `"${date}"`
            ].join(",");
        });

        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `CyberShield_RVU_Cohort_Performance_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    renderAdminDashboard() {
        const students = this.students || [];

        document.getElementById('statTotalStudents').innerText = students.length;

        const scores = students.filter(s => s.attempt).map(s => s.attempt.totalScore);
        const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : "0.0";
        document.getElementById('statAvgAttempt1').innerText = `${avg} / 30`;

        let certCount = 0;
        students.forEach(s => {
            if (s.attempt && s.attempt.percentage >= 60) certCount++;
        });
        document.getElementById('statCertificates').innerText = certCount;
        document.getElementById('statPassRate').innerText = students.length ? `${Math.round((certCount / students.length) * 100)}%` : '0%';

        const tbody = document.getElementById('adminStudentTableBody');
        tbody.innerHTML = '';

        if (students.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="p-4 text-center text-slate-400">No student records found yet.</td></tr>`;
        } else {
            students.forEach((s, index) => {
                const isSelected = this.selectedAdminStudentId === s.id;
                const tr = document.createElement('tr');
                tr.className = `cursor-pointer transition-colors ${
                    isSelected ? 'bg-cyan-500/15 border-l-2 border-l-cyan-400' : 'hover:bg-slate-900/60'
                }`;
                tr.onclick = () => this.selectStudentForInspector(s.id);

                const scoreText = s.attempt ? `${s.attempt.totalScore}/30` : 'Not Taken';
                const accText = s.attempt ? `${s.attempt.percentage}%` : '--';
                const isPassed = s.attempt && s.attempt.percentage >= 60;

                const certActionHtml = s.attempt
                    ? (isPassed
                        ? `<button type="button" onclick="event.stopPropagation(); app.openStudentCertificateById('${s.id}')" class="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 text-[10px] font-bold transition-all inline-flex items-center gap-1.5">
                             <i class="fa-solid fa-certificate"></i> View Certificate
                           </button>`
                        : '<span class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/25 text-[10px]">Not Earned (&lt;60%)</span>')
                    : '<span class="text-slate-500 text-[10px]">Pending</span>';

                tr.innerHTML = `
                    <td class="p-3 font-mono text-slate-500">${index + 1}</td>
                    <td class="p-3">
                        <span class="font-bold text-white flex items-center gap-1.5">
                            ${s.name}
                            ${isSelected ? '<span class="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">Viewing Graph</span>' : ''}
                        </span>
                        <span class="text-[10px] text-slate-400 font-mono">${s.id}</span>
                    </td>
                    <td class="p-3 text-slate-300 font-mono">${s.course || '--'}</td>
                    <td class="p-3 font-mono text-cyan-400">${scoreText}</td>
                    <td class="p-3 font-mono text-emerald-400">${accText}</td>
                    <td class="p-3">${certActionHtml}</td>
                    <td class="p-3 text-right">
                        <button type="button" onclick="event.stopPropagation(); app.deleteStudent('${s.id}')" class="px-2 py-1 rounded bg-slate-800 hover:bg-rose-500/20 hover:text-rose-400 text-slate-400 transition-colors text-[10px]">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        }

        if (this.selectedAdminStudentId) {
            this.renderSelectedStudentInspector();
        }

        this.renderAdminCharts(students);
    }

    renderAdminCharts(students) {
        const threatCtx = document.getElementById('adminCohortThreatChart').getContext('2d');
        if (this.adminCohortChartInstance) this.adminCohortChartInstance.destroy();

        const categoryFailCounts = {};
        this.categories.forEach(c => categoryFailCounts[c.id] = 0);

        students.forEach(s => {
            const att = s.attempt;
            if (att) {
                this.categories.forEach(c => {
                    const sc = att.domainScores[c.id];
                    if (sc && sc.total > 0 && (sc.correct / sc.total) < 0.6) {
                        categoryFailCounts[c.id] += 1;
                    }
                });
            }
        });

        this.adminCohortChartInstance = new Chart(threatCtx, {
            type: 'bar',
            data: {
                labels: this.categories.map(c => c.name),
                datasets: [{
                    label: 'Students Failing Vector (<60%)',
                    data: this.categories.map(c => categoryFailCounts[c.id]),
                    backgroundColor: 'rgba(251, 113, 133, 0.8)',
                    borderColor: '#fb7185',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { ticks: { color: '#94a3b8', stepSize: 2, font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
                    x: { ticks: { color: '#ffffff', font: { size: 9 } }, grid: { display: false } }
                }
            }
        });

        const growthCtx = document.getElementById('adminGrowthChart').getContext('2d');
        if (this.adminGrowthChartInstance) this.adminGrowthChartInstance.destroy();

        const completedStudents = students.filter(s => s.attempt);
        const labels = completedStudents.map(s => s.id.replace('RVU2026', ''));
        const scores = completedStudents.map(s => s.attempt.totalScore);
        const barColors = completedStudents.map(s =>
            s.id === this.selectedAdminStudentId ? 'rgba(250, 204, 21, 0.95)' : 'rgba(56, 189, 248, 0.8)'
        );

        this.adminGrowthChartInstance = new Chart(growthCtx, {
            type: 'bar',
            data: {
                labels: labels.length ? labels : ['No Submissions'],
                datasets: [{
                    label: 'Total Score (out of 30)',
                    data: scores.length ? scores : [0],
                    backgroundColor: barColors,
                    borderColor: '#38bdf8',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                onClick: (event, elements) => {
                    if (elements.length > 0 && completedStudents.length > 0) {
                        const clickedIdx = elements[0].index;
                        const clickedStudent = completedStudents[clickedIdx];
                        if (clickedStudent) {
                            this.selectStudentForInspector(clickedStudent.id);
                        }
                    }
                },
                plugins: { legend: { display: false } },
                scales: {
                    y: { max: 30, min: 0, ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
                    x: { ticks: { color: '#ffffff', font: { size: 9 } }, grid: { display: false } }
                }
            }
        });
    }

    async deleteStudent(studentId) {
        if (!confirm(`Remove record for student ID: ${studentId}?`)) return;
        try {
            const res = await fetch(`/api/students/${encodeURIComponent(studentId)}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (res.ok && data.students) {
                this.students = data.students;
            }
            if (this.selectedAdminStudentId === studentId) {
                this.selectedAdminStudentId = null;
                document.getElementById('selectedStudentInspector').classList.add('hidden');
            }
            this.renderAdminDashboard();
        } catch (err) {
            alert('Failed to delete student record.');
        }
    }

    async seedMockData() {
        try {
            const res = await fetch('/api/students/reset', { method: 'POST' });
            const data = await res.json();
            if (res.ok && data.students) {
                this.students = data.students;
            }
            this.selectedAdminStudentId = null;
            document.getElementById('selectedStudentInspector').classList.add('hidden');
            this.renderAdminDashboard();
        } catch (err) {
            alert('Failed to reset cohort records.');
        }
    }
}

let app;
window.onload = async function () {
    app = new CyberQuizApp();
    await app.init();
};