// --- DUMMY CREDENTIALS for pre-filling login form (from main.html) ---
const users = {
    'client@kaammitra.com': { password: 'client123', type: 'client', name: 'John Doe', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-4.0.3&w=100&h=100&fit=crop' },
    'worker@kaammitra.com': { password: 'worker123', type: 'worker', name: 'Rajesh Kumar', avatar: 'https://images.unsplash.com/photo-1566492031773-4f4e44671d6c?ixlib=rb-4.0.3&w=100&h=100&fit=crop' },
    'admin@kaammitra.com': { password: 'admin123', type: 'admin', name: 'Admin User', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&w=100&h=100&fit=crop' }
};

// --- GLOBAL STATE ---
let currentUser = null; // Stores user data *from backend* after successful login
let isLoggedIn = false;
let allSkills = []; // To store skills for worker profile

// --- EVENT LISTENERS ---
document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('signupForm').addEventListener('submit', handleSignup);
    document.getElementById('forgotPasswordForm')?.addEventListener('submit', handleForgotPassword);
    document.getElementById('emailVerificationForm')?.addEventListener('submit', handleEmailVerification);
    document.getElementById('postJobForm')?.addEventListener('submit', handlePostJob);
    document.getElementById('workerProfileForm')?.addEventListener('submit', handleUpdateProfile);

    document.getElementById('dashboardLink')?.addEventListener('click', (e) => {
        e.preventDefault();
        showDashboard();
    });

    // Add click listeners to nav links
    document.querySelectorAll('.nav-links a[href="#home"]').forEach(a => a.addEventListener('click', showHomePage));
    document.querySelectorAll('.nav-links a[href="#features"]').forEach(a => a.addEventListener('click', showHomePage));
}

// --- NOTIFICATION ---
function showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    const p = document.createElement('p');
    p.textContent = message; // Safely set text content
    notification.innerHTML = ''; // Clear previous
    notification.appendChild(p);

    notification.className = 'notification'; // Reset classes
    notification.classList.add(type, 'show');
    setTimeout(() => {
        notification.classList.remove('show');
    }, 4000);
}

// --- MODAL & PAGE CONTROLS ---
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if(modal) modal.classList.remove('active');
}

function closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.classList.remove('active');
    });
}

function showLogin() {
    closeAllModals();
    document.getElementById('loginModal').classList.add('active');
}

// Function to pre-fill login based on button clicked (from main.html)
function openLogin(type) {
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');

    // Use dummy credentials just for pre-filling the form
    if (type === 'client' && users['client@kaammitra.com']) {
        emailInput.value = 'client@kaammitra.com';
        passwordInput.value = users['client@kaammitra.com'].password;
    } else if (type === 'worker' && users['worker@kaammitra.com']) {
        emailInput.value = 'worker@kaammitra.com';
        passwordInput.value = users['worker@kaammitra.com'].password;
    } else { // Default or admin or 'any' clicked
         emailInput.value = 'admin@kaammitra.com';
         // Use the actual password expected by the DB hash
         passwordInput.value = 'admin123';
    }
    showLogin(); // Show the modal
}


async function showSignup(type = null) {
    closeAllModals();
    document.getElementById('signupModal').classList.add('active');

    const signupTypeSelect = document.getElementById('signupType');
    if (type === 'client') {
        signupTypeSelect.value = 'client';
    } else if (type === 'worker') { // 'worker' matches the HTML value
        signupTypeSelect.value = 'worker';
    } else {
        signupTypeSelect.value = ''; // Clear if no type specified
    }
    // Note: The main.html signup form doesn't show skills, location, bio
    // It's simpler than the previous version that needed skill loading here.
}


function handleForgotPassword(e) {
    e.preventDefault();
    // This is UI only as the backend for it isn't built
    showNotification('Password reset functionality not implemented yet.', 'warning');
    closeModal('forgotPasswordModal');
}

function handleEmailVerification(e) {
    e.preventDefault();
    // This is UI only
    showNotification('Email verification not implemented yet. Please login.', 'warning');
    closeModal('emailVerificationModal');
    showLogin();
}


function hideAllSections() {
    // Hide home page sections
    document.querySelector('.hero')?.style.setProperty('display', 'none');
    document.querySelector('.stats')?.style.setProperty('display', 'none');
    document.querySelector('.features')?.style.setProperty('display', 'none');
    // Hide all dashboards
    document.getElementById('clientDashboard')?.classList.add('hidden');
    document.getElementById('workerDashboard')?.classList.add('hidden');
    document.getElementById('adminDashboard')?.classList.add('hidden');
}


function showHomePage(e) {
    if(e) e.preventDefault();
    hideAllSections();
    // Show home page sections
    document.querySelector('.hero')?.style.setProperty('display', 'block');
    document.querySelector('.stats')?.style.setProperty('display', 'block');
    document.querySelector('.features')?.style.setProperty('display', 'block');

    // Update nav link active state
    document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
    document.querySelector('.nav-links a[href="#home"]')?.classList.add('active');
    document.querySelector('.nav-links a[href="#features"]')?.classList.add('active');
    document.getElementById('dashboardLink')?.classList.remove('active');
}

function switchTab(tabName) {
    const dashboards = document.querySelectorAll('.dashboard');
    let currentDashboardId = null;
    dashboards.forEach(d => {
        if (!d.classList.contains('hidden')) {
            currentDashboardId = d.id;
        }
    });

    if (!currentDashboardId) {
        console.warn("SwitchTab called but no dashboard is visible.");
        return;
    }


    const tabs = document.querySelectorAll(`#${currentDashboardId} .tab-content`);
    const btns = document.querySelectorAll(`#${currentDashboardId} .tab-btn`);

    let foundTab = false;
    tabs.forEach(tab => {
        if(tab.id === tabName) {
            tab.classList.add('active');
            foundTab = true;
        } else {
            tab.classList.remove('active');
        }
    });

    // Fallback if target tab ID doesn't exist
    if (!foundTab) {
        console.error(`Tab content with ID ${tabName} not found.`);
        const firstTab = document.querySelector(`#${currentDashboardId} .tab-content`);
        if(firstTab) firstTab.classList.add('active'); // Activate first tab instead
    }

    let foundBtn = false;
    btns.forEach(btn => {
         if (btn.getAttribute('onclick')?.includes(`'${tabName}'`)) {
            btn.classList.add('active');
            foundBtn = true;
         } else {
            btn.classList.remove('active');
         }
    });
     // Fallback if button not found (or onclick doesn't match ID)
    if (!foundBtn) {
        const firstBtn = document.querySelector(`#${currentDashboardId} .tab-btn`);
        if(firstBtn) firstBtn.classList.add('active');
    }
}


// --- AUTHENTICATION API CALLS ---

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ email, password })
        });

        const result = await response.json();

        if (response.ok && result.success) {
            currentUser = result.user; // Store user object from backend
            isLoggedIn = true;
            closeModal('loginModal');

            document.getElementById('authButtons').classList.add('hidden');
            document.getElementById('userProfile').classList.remove('hidden');
            document.getElementById('userName').textContent = currentUser.name;
            document.getElementById('userAvatar').src = currentUser.avatar;
            document.getElementById('dashboardLink').classList.remove('hidden');

            showNotification(`Welcome back, ${currentUser.name}!`, 'success');
            showDashboard(); // <- This will show the correct dashboard based on currentUser.role
        } else {
            showNotification(result.error || 'Invalid email or password', 'error');
            currentUser = null;
            isLoggedIn = false;
        }
    } catch (error) {
        console.error('Login error:', error);
        showNotification('An error occurred during login. Please try again.', 'error');
        currentUser = null;
        isLoggedIn = false;
    }
}

async function handleSignup(e) {
    e.preventDefault();

    const name = document.getElementById('signupName').value;
    const email = document.getElementById('signupEmail').value;
    const phone = document.getElementById('signupPhone').value;
    const password = document.getElementById('signupPassword').value;
    const confirmPassword = document.getElementById('signupConfirmPassword').value;
    const type = document.getElementById('signupType').value; // 'client' or 'worker'

    if (password !== confirmPassword) {
        showNotification('Passwords do not match!', 'error'); return;
    }
    if (!type) {
        showNotification('Please select account type', 'error'); return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
         showNotification('Please enter a valid email address.', 'error'); return;
    }
    if (!/^\+?[0-9\s-()]{10,}$/.test(phone)) {
         showNotification('Please enter a valid phone number.', 'error'); return;
    }


    // Backend expects 'kaamdar' role for 'worker' type from form
    let endpoint = (type === 'client') ? '/api/register/client' : '/api/register/kaamdar';
    let payload = { name, email, phone_number: phone, password };

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        const result = await response.json();

        if (response.ok && result.success) {
            showNotification('Registration successful! Please login.', 'success');
            closeModal('signupModal');
            // Pre-fill login form with the newly registered email
            document.getElementById('loginEmail').value = email;
            document.getElementById('loginPassword').value = '';
            showLogin();
        } else {
            showNotification(result.error || 'Registration failed.', 'error');
        }
    } catch (error) {
        console.error('Signup error:', error);
        showNotification('An error occurred during registration. Please try again.', 'error');
    }
}


async function logout() {
    try {
        const response = await fetch('/api/logout', { method: 'POST' });
        if(!response.ok) console.error("Logout failed on backend");
    } catch (error) {
        console.error("Logout fetch error", error);
    } finally {
        isLoggedIn = false;
        currentUser = null;

        document.getElementById('authButtons').classList.remove('hidden');
        document.getElementById('userProfile').classList.add('hidden');
        document.getElementById('dashboardLink').classList.add('hidden');

        showHomePage();
        showNotification('Logged out successfully', 'success');
    }
}

// --- DASHBOARD API CALLS & RENDERING ---

async function showDashboard() {
    if (!isLoggedIn || !currentUser) {
        showNotification('Please login first.', 'warning');
        showLogin();
        return;
    }

    hideAllSections();
    document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
    document.getElementById('dashboardLink')?.classList.add('active');

    showNotification('Loading dashboard...', 'success');

    try {
        let response;
        let data;
        let targetDashboardId;
        let renderFunction;

        // *** Use currentUser.role to determine dashboard ***
        const userRole = currentUser.role;

        if (userRole === 'client') {
            response = await fetch('/api/client-dashboard');
            targetDashboardId = 'clientDashboard';
            renderFunction = renderClientDashboard;
        } else if (userRole === 'kaamdar') { // Check against backend role 'kaamdar'
            response = await fetch('/api/kaamdar-dashboard');
            targetDashboardId = 'workerDashboard'; // HTML ID is workerDashboard
            renderFunction = renderWorkerDashboard;
        } else if (userRole === 'admin') {
            response = await fetch('/api/admin-dashboard');
            targetDashboardId = 'adminDashboard';
            renderFunction = renderAdminDashboard;
        } else {
             throw new Error(`Unknown user role: ${userRole}`);
        }

        if (!response.ok) throw await generateError(response, `Failed to load ${userRole} dashboard`);
        data = await response.json();

        // Render and display
        if (renderFunction) renderFunction(data);
        const dashboardElement = document.getElementById(targetDashboardId);
        if (dashboardElement) {
            dashboardElement.classList.remove('hidden');
            // Ensure first tab is active by default after loading
             const firstBtn = document.querySelector(`#${targetDashboardId} .tab-btn`);
             if (firstBtn) {
                  const firstTabId = firstBtn.getAttribute('onclick').match(/'([^']+)'/)?.[1];
                  if (firstTabId) switchTab(firstTabId);
             }

        } else {
            throw new Error(`Dashboard element #${targetDashboardId} not found in HTML.`);
        }

    } catch (error) {
        console.error('Dashboard load error:', error);
        showNotification(error.message, 'error');
        if (error.status === 401) {
            setTimeout(logout, 1500);
        } else {
             showHomePage();
        }
    }
}


// Helper to generate error messages from fetch responses
async function generateError(response, defaultMessage) {
     let message = defaultMessage;
     try {
         const errorData = await response.json();
         message = errorData.error || errorData.message || defaultMessage;
     } catch (e) { /* Ignore parsing error */ }
     const error = new Error(message);
     error.status = response.status;
     return error;
}


// --- CLIENT DASHBOARD ---
function renderClientDashboard(data) {
    const { jobs, workers, skills } = data;
    renderClientProjects(jobs);
    renderServices(workers);
    populateJobCategories(skills);
    switchTab('browse-services'); // Default to browse tab
}

function renderServices(workers) {
    const grid = document.getElementById('servicesGrid');
    grid.innerHTML = '';
    if (!workers || workers.length === 0) {
        grid.innerHTML = '<p>No verified workers found at this time.</p>';
        return;
    }

    workers.forEach(worker => {
        const card = document.createElement('div');
        card.className = 'service-card';
        card.innerHTML = `
            <div class="service-img">
                <img src="${worker.avatar}" alt="${worker.name}">
                ${worker.is_verified ? '<div class="badge" style="position: absolute; top: 10px; right: 10px;"><i class="fas fa-check-circle"></i> Verified</div>' : ''}
            </div>
            <div class="service-info">
                <div style="font-size: 1.2rem; font-weight: 600; margin-bottom: 10px;">${worker.name || 'Unnamed Worker'}</div>
                 <div style="display: flex; align-items: center; gap: 10px; margin: 15px 0;">
                    <img src="${worker.avatar}" style="width: 40px; height: 40px; border-radius: 50%;" alt="${worker.name}">
                    <div>
                        <div style="font-weight: 600;">${worker.name || 'Unnamed'}</div>
                        <div style="font-size: 0.85rem; color: #666;">${worker.skills_list && worker.skills_list.length > 0 ? worker.skills_list[0] : 'Worker'}</div>
                    </div>
                </div>
                <div style="color: var(--warning); margin-bottom: 10px;">
                    ${generateStars(worker.average_rating)} ${worker.average_rating.toFixed(1)} (${worker.reviews_count} reviews)
                </div>
                <div style="margin-bottom: 10px; font-size: 0.9rem; color: #666;">
                    <i class="fas fa-images"></i> ${worker.portfolio_count} portfolio items
                </div>
                <button class="btn" style="width: 100%;" onclick="viewWorkerProfile(${worker.user_id})">View Profile</button>
            </div>
        `;
        grid.appendChild(card);
    });
}

function generateStars(rating) {
     const fullStars = Math.floor(rating);
     const halfStar = rating % 1 >= 0.5 ? 1 : 0; // Basic half-star logic
     const emptyStars = 5 - fullStars - halfStar;
     // You might need CSS to visually represent half stars better
     return '⭐'.repeat(fullStars) + (halfStar ? '🌟' : '') + '☆'.repeat(emptyStars);
}

function renderClientProjects(projects) {
    const tbody = document.getElementById('clientProjectsTable');
    tbody.innerHTML = '';
    if (!projects || projects.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">No projects posted yet.</td></tr>';
        return;
    }

    projects.forEach(project => {
        const row = document.createElement('tr');
        let workerName = project.kaamdar_profiles ? project.kaamdar_profiles.name : 'Pending Assignment';

        row.innerHTML = `
            <td>${project.skills ? project.skills.name : 'Unknown Service'}</td>
            <td>${workerName}</td>
            <td>${new Date(project.created_at).toLocaleDateString()}</td>
            <td><span class="status-badge ${project.status}">${project.status.toUpperCase()}</span></td>
            <td>
                ${project.status === 'complete' ? `<span>Reviewed</span>` :
                  project.status === 'assigned' ? `<button class="btn btn-small" onclick="showReviewModal(${project.id})">Submit Review</button>` :
                  '<button class="btn btn-small btn-secondary">View Details</button>'}
            </td>
        `;
        tbody.appendChild(row);
    });
}

function populateJobCategories(skills) {
    const select = document.getElementById('jobCategory');
    select.innerHTML = '<option value="">Select Category...</option>'; // Clear existing
    if (skills) {
        skills.forEach(skill => {
            select.innerHTML += `<option value="${skill.id}">${skill.name}</option>`;
        });
    }
}

async function handlePostJob(e) {
    e.preventDefault();

    const payload = {
        // jobTitle is not sent separately, included in description
        skill_id: document.getElementById('jobCategory').value,
        description: document.getElementById('jobDescription').value,
        location: document.getElementById('jobLocation').value,
        budget: document.getElementById('jobBudget').value
    };

    if (!payload.skill_id || !payload.location || !payload.description || !payload.budget) {
        showNotification('Please fill all required fields.', 'error');
        return;
    }

    try {
        const response = await fetch('/api/jobs', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        const result = await response.json();
        if (response.ok && result.success) {
            showNotification('Job posted successfully! Notifying workers.', 'success');
            document.getElementById('postJobForm').reset();
            switchTab('my-projects');
            showDashboard(); // Reload data
        } else {
            showNotification(result.error || 'Failed to post job.', 'error');
        }
    } catch (error) {
        console.error('Job post error:', error);
        showNotification('An error occurred posting the job.', 'error');
    }
}

function showReviewModal(jobId) {
    // Basic prompt version from main.html
    const reviewText = prompt('Please enter your review:');
    if (reviewText !== null) { // Check if user cancelled prompt
        const rating = prompt('Please rate this job (1-5 stars):');
        const ratingNum = parseInt(rating);
        if (isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
            showNotification('Invalid rating. Please enter a number between 1 and 5.', 'error');
            return;
        }
        performSubmitReview(jobId, ratingNum, reviewText || ''); // Send empty string if no comment
    }
}


async function performSubmitReview(jobId, rating, comment) {
    try {
        const response = await fetch('/api/review', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ job_id: jobId, rating, comment })
        });
        if (response.ok) {
            showNotification('Review submitted!', 'success');
            showDashboard(); // Refresh dashboard
        } else {
            const result = await response.json();
            showNotification(result.error || 'Failed to submit review.', 'error');
        }
    } catch (error) {
        console.error('Review error:', error);
        showNotification('An error occurred submitting the review.', 'error');
    }
}

// --- WORKER DASHBOARD ---
function renderWorkerDashboard(data) {
    const { profile, kaamdar_skills, all_skills, portfolio, jobs, reviews, avg_rating } = data;

    window.allSkills = all_skills || []; // Ensure allSkills is updated

    // --- Profile Tab ---
    document.getElementById('workerNameDisplay').textContent = profile.name || 'Worker Name';
    const skillsText = kaamdar_skills.length > 0
        ? kaamdar_skills.map(s => s.skills?.name).filter(Boolean).join(', ')
        : 'No skills added yet.';
    // Assuming experience isn't directly in profile, might need calculation or another field
    document.getElementById('workerSkillsDisplay').textContent = `${skillsText}`; // Removed experience part for now

    document.getElementById('workerName').value = profile.name || '';
    document.getElementById('workerPhone').value = currentUser.phone_number || '';
    document.getElementById('workerEmail').value = currentUser.email || '';
    document.getElementById('workerLocation').value = profile.location || '';
    document.getElementById('workerBio').value = profile.bio || '';
    document.getElementById('workerAvatar').src = currentUser.avatar || 'https://avatar.iran.liara.run/public/4';
    // Removed experience and rate fields as they weren't in main.html form

    // Populate skills checkboxes
    const skillsListDiv = document.getElementById('workerSkillsCheckboxList');
    skillsListDiv.innerHTML = '';
    const mySkillIds = new Set(kaamdar_skills.map(s => s.skill_id));
    if(window.allSkills.length > 0) {
        window.allSkills.forEach(skill => {
            const checked = mySkillIds.has(skill.id) ? 'checked' : '';
            skillsListDiv.innerHTML += `
                <label style="display: block; cursor: pointer;">
                    <input type="checkbox" name="worker_skills" value="${skill.id}" ${checked}>
                    ${skill.name}
                </label>
            `;
        });
    } else {
        skillsListDiv.innerHTML = '<p>No skills available to add.</p>';
    }

    // --- Verification Tab ---
    const verificationStatus = document.getElementById('verificationStatusDisplay');
    const docUrlElement = document.getElementById('verificationDocUrl');
    docUrlElement.innerHTML = '';
    if (profile.is_verified) {
        verificationStatus.innerHTML = '<strong>Verification Status:</strong> <span class="status-badge verified">Verified</span>';
    } else if (profile.verification_doc_url) {
        verificationStatus.innerHTML = '<strong>Verification Status:</strong> <span class="status-badge pending">Pending Review</span>';
        docUrlElement.innerHTML = `Uploaded Document: ${profile.verification_doc_url} (Stub)`;
    } else {
        verificationStatus.innerHTML = '<strong>Verification Status:</strong> <span class="status-badge rejected">Not Verified</span>';
        docUrlElement.innerHTML = 'No document uploaded yet.';
    }

    // --- My Jobs Tab --- (Changed from Job Alerts)
    const jobList = document.getElementById('jobAlertsList'); // Re-using element ID from HTML
    jobList.innerHTML = '';
    if (!jobs || jobs.length === 0) {
        jobList.innerHTML = '<p>No jobs assigned to you yet.</p>';
    } else {
        jobs.forEach(job => {
            jobList.innerHTML += `
                <div class="job-alert">
                    <h4>${job.skills?.name || 'Unknown Service'}</h4>
                    <p><i class="fas fa-map-marker-alt"></i> ${job.location}</p>
                    <p style="white-space: pre-wrap;">${job.description}</p>
                    <p>Status: <span class="status-badge ${job.status}">${job.status}</span></p>
                    </div>
            `;
        });
    }

    // --- Portfolio Tab ---
    const skillReelsGrid = document.getElementById('skillReelsGrid');
    skillReelsGrid.innerHTML = '';
    if (!portfolio || portfolio.length === 0) {
        skillReelsGrid.innerHTML = '<p>Your portfolio is empty. Add your work!</p>';
    } else {
        portfolio.forEach(item => {
            // Use placeholder URL from stub
            const imageUrl = item.image_url || `https://via.placeholder.com/300x200.png?text=Portfolio+${currentUser.id}`;
            skillReelsGrid.innerHTML += `
                <div class="reel-item">
                    <img src="${imageUrl}" alt="${item.description}">
                    <div class="reel-overlay">${item.description || 'Portfolio Item'}</div>
                </div>
            `;
        });
    }

    // --- Ratings Tab ---
    document.getElementById('workerRatingNumber').textContent = avg_rating.toFixed(1);
    document.getElementById('workerRatingStars').textContent = generateStars(avg_rating);
    document.getElementById('workerRatingCount').textContent = `Based on ${reviews.length} reviews`;

    const workerReviewsList = document.getElementById('workerReviewsList');
    workerReviewsList.innerHTML = '';
    if (!reviews || reviews.length === 0) {
        workerReviewsList.innerHTML = '<p>You have no reviews yet.</p>';
    } else {
        // Sort reviews newest first
        reviews.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        reviews.forEach(review => {
            workerReviewsList.innerHTML += `
                <div class="review-card">
                    <div class="review-header">
                        <div style="color: var(--warning);">${generateStars(review.rating)}</div>
                        <div style="font-size: 0.85rem; color: #666;">${new Date(review.created_at).toLocaleDateString()}</div>
                    </div>
                    <p>${review.comment || '<i>No comment provided.</i>'}</p>
                </div>
            `;
        });
    }
    switchTab('worker-profile'); // Default to profile tab
}


async function handleUpdateProfile(e) {
    e.preventDefault();

    const selectedSkillIds = Array.from(document.querySelectorAll('#workerSkillsCheckboxList input:checked'))
                                 .map(input => input.value);

    const payload = {
        name: document.getElementById('workerName').value,
        location: document.getElementById('workerLocation').value,
        bio: document.getElementById('workerBio').value,
        skill_ids: selectedSkillIds
        // experience: document.getElementById('workerExperience').value, // Add if field exists
        // rate: document.getElementById('workerRate').value // Add if field exists
    };

    try {
        const response = await fetch('/api/kaamdar/profile', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        const result = await response.json();
        if (response.ok && result.success) {
            showNotification('Profile updated!', 'success');
            // Update local user object and UI immediately
            currentUser.name = payload.name;
            currentUser.location = payload.location;
            document.getElementById('userName').textContent = currentUser.name;
            document.getElementById('workerNameDisplay').textContent = payload.name;
            const skillsText = window.allSkills // Use globally stored skills
                .filter(s => selectedSkillIds.includes(s.id.toString()))
                .map(s => s.name).join(', ') || 'No skills added yet.';
            document.getElementById('workerSkillsDisplay').textContent = skillsText;

        } else {
            showNotification(result.error || 'Failed to update profile.', 'error');
        }
    } catch (error) {
        console.error('Profile update error:', error);
        showNotification('An error occurred during profile update.', 'error');
    }
}

// --- ADMIN DASHBOARD ---
function renderAdminDashboard(data) {
    const { unverified_kaamdars, all_users, stats } = data;

    // Stats
    document.getElementById('statTotalUsers').textContent = stats.total_users;
    document.getElementById('statVerifiedWorkers').textContent = stats.verified_workers;
    document.getElementById('statClients').textContent = stats.clients;
    document.getElementById('statPendingVerifications').textContent = stats.pending_verifications;

    // All Users Tab
    const usersTbody = document.getElementById('adminUsersTable');
    usersTbody.innerHTML = '';
    if (!all_users || all_users.length === 0) {
        usersTbody.innerHTML = '<tr><td colspan="7" style="text-align: center;">No users found.</td></tr>';
    } else {
        all_users.forEach(user => {
            usersTbody.innerHTML += `
                <tr>
                    <td>${user.name || 'N/A'}</td>
                    <td>${user.email || 'N/A'}</td>
                    <td>${user.phone_number}</td>
                    <td>${user.role}</td>
                    <td><span class="status-badge ${user.status?.toLowerCase() || 'unknown'}">${user.status || 'Unknown'}</span></td>
                    <td>${new Date(user.created_at).toLocaleDateString()}</td>
                    <td>
                        <button class="btn btn-small btn-secondary" onclick="viewUserDetails(${user.id})">View</button>
                    </td>
                </tr>
            `;
        });
    }

    // Verification Panel Tab
    const verificationList = document.getElementById('verificationList');
    verificationList.innerHTML = '';
    if (!unverified_kaamdars || unverified_kaamdars.length === 0) {
        verificationList.innerHTML = '<p>No pending verifications.</p>';
    } else {
        unverified_kaamdars.forEach(kaamdar => {
            verificationList.innerHTML += `
                <div class="verification-item">
                    <h4>${kaamdar.name}</h4>
                    <p>${kaamdar.users?.email || 'No Email'} | ${kaamdar.users?.phone_number || 'No Phone'}</p>
                    <p>Location: ${kaamdar.location}</p>
                    <p>Bio: ${kaamdar.bio || 'N/A'}</p>
                    <p>Doc: ${kaamdar.verification_doc_url ? `<span>${kaamdar.verification_doc_url} (Stub)</span>` : 'Not Uploaded'}</p>
                    <div class="verification-actions">
                        <button class="btn btn-small btn-success" onclick="approveVerification(${kaamdar.user_id})">
                            <i class="fas fa-check"></i> Approve
                        </button>
                        <button class="btn btn-small btn-danger" onclick="rejectVerification(${kaamdar.user_id})">
                            <i class="fas fa-times"></i> Reject
                        </button>
                    </div>
                </div>
            `;
        });
    }
    switchTab('admin-verification'); // Default to verification tab
}


async function approveVerification(kaamdar_id) {
    if (!confirm('Are you sure you want to approve this Kaamdar?')) return;

    try {
        const response = await fetch(`/admin/verify/${kaamdar_id}`, {
            method: 'POST'
        });
        const result = await response.json();
        if (response.ok && result.success) {
            showNotification('Kaamdar verified!', 'success');
            showDashboard(); // Refresh admin dashboard
        } else {
            showNotification(result.error || 'Verification failed.', 'error');
        }
    } catch (error) {
        console.error('Approve error:', error);
        showNotification('An error occurred during verification.', 'error');
    }
}

function rejectVerification(kaamdar_id) {
    // In a real app, you'd call a 'reject' endpoint, possibly with a reason
    if (confirm('Are you sure you want to reject this verification? (This action is not fully implemented)')) {
        showNotification('Reject function not fully implemented. Verification status remains pending.', 'warning');
        // Example: Call API -> /admin/reject/{kaamdar_id}
        // Then refresh dashboard: showDashboard();
    }
}


// --- FILE UPLOADS (Stubbed - interacts with backend stubs) ---

async function handleDocumentUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    showNotification('Uploading document...', 'success');
    const formData = new FormData();
    formData.append('file', file);

    try {
        const response = await fetch('/api/verification-upload', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();
        if (response.ok && result.success) {
            showNotification('Document uploaded for verification!', 'success');
             // Update UI immediately with the mock URL from backend stub
             const docUrlElement = document.getElementById('verificationDocUrl');
             if (docUrlElement) {
                 docUrlElement.innerHTML = `Uploaded Document: ${result.doc_url} (Stub)`;
             }
             // Optionally disable further uploads until reviewed?
        } else {
            showNotification(result.error || 'Upload failed.', 'error');
        }
    } catch (error) {
        console.error('Upload error:', error);
        showNotification('An error occurred during document upload.', 'error');
    }
}

async function handleReelUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const description = prompt("Enter a brief description for this portfolio item:", file.name);

    showNotification('Uploading to portfolio...', 'success');
    const formData = new FormData();
    formData.append('file', file);
    if(description) { // Only append description if user provided one
        formData.append('description', description);
    }

    try {
        const response = await fetch('/api/portfolio-upload', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();
        if (response.ok && result.success) {
            showNotification('Portfolio item added!', 'success');
            // Refresh the dashboard to show the new item
            showDashboard();
        } else {
            showNotification(result.error || 'Upload failed.', 'error');
        }
    } catch (error) {
        console.error('Portfolio upload error:', error);
        showNotification('An error occurred during portfolio upload.', 'error');
    }
}

// --- OTHER FUNCTIONS (Placeholders) ---
function viewWorkerProfile(workerId) {
    showNotification(`Viewing profile for worker ID: ${workerId} (Not Implemented)`, 'success');
    // Fetch worker details /api/worker/{workerId} and show in a modal/page
}
function viewUserDetails(userId) {
    showNotification(`Viewing details for user ID: ${userId} (Not Implemented)`, 'success');
    // Fetch user details and show in a modal
}

// --- Make sure functions needed by HTML onclick are globally accessible ---
// Assign functions to window object if they are called directly via onclick="" in HTML
window.closeModal = closeModal;
window.showLogin = showLogin;
window.showSignup = showSignup;
window.showForgotPassword = handleForgotPassword; // Link directly for now
window.handleEmailVerification = handleEmailVerification; // Link directly
window.resendVerificationCode = () => showNotification('Resend code functionality not implemented.', 'warning'); // Stub
window.logout = logout;
window.openLogin = openLogin; // Make sure this is assigned
window.showDashboard = showDashboard;
window.switchTab = switchTab;
window.showHomePage = showHomePage;
window.handleDocumentUpload = handleDocumentUpload;
window.handleReelUpload = handleReelUpload;
window.approveVerification = approveVerification; // Connect button
window.rejectVerification = rejectVerification; // Connect button
window.viewWorkerProfile = viewWorkerProfile; // Stub
window.showReviewModal = showReviewModal; // Connect button to modal/prompt logic
window.viewUserDetails = viewUserDetails; // Stub
// Add stubs for any other onclick handlers if needed
window.handleProfilePictureUpload = (event) => showNotification('Profile picture upload not implemented yet.', 'warning');
window.submitVerification = () => showNotification('Submit verification called (check console for uploads).', 'success');
window.removeDocument = (containerId, docId) => showNotification('Remove document not implemented.', 'warning');
window.applyForJob = (jobId) => showNotification(`Applying for job ${jobId}... (Not Implemented)`, 'success');
window.playVideo = (videoId) => showNotification(`Playing video ${videoId}... (Not Implemented)`, 'success');
window.suspendUser = (index) => showNotification(`Suspend user ${index}... (Not Implemented)`, 'warning');
window.viewVerificationDocs = (requestId) => showNotification(`Viewing docs for ${requestId}... (Not Implemented)`, 'success');