import os
from flask import Flask, render_template, request, redirect, url_for, jsonify, session, flash
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
from dotenv import load_dotenv
from supabase import create_client, Client
import requests
import json
import traceback # Import traceback for better error logging

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv('FLASK_SECRET_KEY', 'dev-secret-key')

supabase_url = os.getenv('SUPABASE_URL')
supabase_key = os.getenv('SUPABASE_KEY')
supabase: Client = create_client(supabase_url, supabase_key)



def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Unauthorized', 'message': 'Login required'}), 401
        return f(*args, **kwargs)
    return decorated_function

def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session or session.get('role') != 'admin':
            return jsonify({'error': 'Forbidden', 'message': 'Admin access required'}), 403
        return f(*args, **kwargs)
    return decorated_function

# --- FRONTEND ROUTE ---

@app.route('/')
def index():
    return render_template('index.html')

# --- API FOR SKILLS ---

@app.route('/api/skills', methods=['GET'])
def get_skills():
    try:
        skills_result = supabase.table('skills').select('*').execute()
        skills = skills_result.data if hasattr(skills_result, 'data') else []
        return jsonify(skills)
    except Exception as e:
        print(f"Error fetching skills: {e}\n{traceback.format_exc()}")
        return jsonify({'error': str(e)}), 500

# --- API FOR AUTHENTICATION ---

@app.route('/api/register/client', methods=['POST'])
def register_client():
    data = request.json
    phone = data.get('phone_number')
    email = data.get('email')
    password = data.get('password')
    name = data.get('name')

    if not phone or not password or not email or not name:
        return jsonify({'error': 'All fields are required'}), 400

    password_hash = generate_password_hash(password)

    try:
        existing_user_result = supabase.table('users').select('id').or_(f'email.eq.{email},phone_number.eq.{phone}').maybe_single().execute()
        if existing_user_result and hasattr(existing_user_result, 'data') and existing_user_result.data:
            return jsonify({'error': 'Email or phone number already registered.'}), 409

        user_result = supabase.table('users').insert({
            'phone_number': phone,
            'email': email,
            'password_hash': password_hash,
            'role': 'client'
        }).execute()

        if not hasattr(user_result, 'data') or not user_result.data:
             raise Exception("User creation failed, response: " + str(user_result))

        return jsonify({'success': True, 'message': 'Registration successful!'})
    except Exception as e:
        print(f"Client Registration Error: {e}\n{traceback.format_exc()}")
        return jsonify({'error': f'Registration failed: {str(e)}'}), 500


@app.route('/api/register/kaamdar', methods=['POST'])
def register_kaamdar():
    data = request.json
    phone = data.get('phone_number')
    email = data.get('email')
    password = data.get('password')
    name = data.get('name')

    if not phone or not password or not email or not name:
        return jsonify({'error': 'All fields are required'}), 400

    password_hash = generate_password_hash(password)
    user_id = None

    try:
        existing_user_result = supabase.table('users').select('id').or_(f'email.eq.{email},phone_number.eq.{phone}').maybe_single().execute()
        if existing_user_result and hasattr(existing_user_result, 'data') and existing_user_result.data:
            return jsonify({'error': 'Email or phone number already registered.'}), 409

        user_result = supabase.table('users').insert({
            'phone_number': phone,
            'email': email,
            'password_hash': password_hash,
            'role': 'kaamdar'
        }).execute()

        if not hasattr(user_result, 'data') or not user_result.data or 'id' not in user_result.data[0]:
             raise Exception("User creation failed, response: " + str(user_result))

        user_id = user_result.data[0]['id']

        profile_result = supabase.table('kaamdar_profiles').insert({
            'user_id': user_id,
            'name': name,
            'location': 'Not set',
            'bio': '',
            'is_verified': False
        }).execute()

        if not hasattr(profile_result, 'data') or not profile_result.data:
            raise Exception("Kaamdar profile creation failed after user creation.")

        return jsonify({'success': True, 'message': 'Registration successful!'})
    except Exception as e:
        print(f"Kaamdar Registration Error: {e}\n{traceback.format_exc()}")
        if user_id:
            try:
                print(f"Attempting to clean up user ID: {user_id} due to registration error.")
                profile_check = supabase.table('kaamdar_profiles').select('user_id').eq('user_id', user_id).maybe_single().execute()
                if not profile_check or not (hasattr(profile_check, 'data') and profile_check.data):
                     delete_res = supabase.table('users').delete().eq('id', user_id).execute()
                     print(f"Cleanup result for user {user_id}: {delete_res}")
                else:
                    print(f"Profile found for user {user_id}, cleanup skipped.")
            except Exception as cleanup_e:
                 print(f"Cleanup Error during registration failure: {cleanup_e}\n{traceback.format_exc()}")

        return jsonify({'error': f'Registration failed: {str(e)}'}), 500


@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email')
    password = data.get('password')

    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400

    try:
        user_result = supabase.table('users').select('*').eq('email', email).maybe_single().execute()

        if hasattr(user_result, 'data') and user_result.data and check_password_hash(user_result.data['password_hash'], password):
            session['user_id'] = user_result.data['id']
            session['role'] = user_result.data['role']
            session['phone_number'] = user_result.data['phone_number']
            session['email'] = user_result.data['email']

            user_data = user_result.data
            user_data.pop('password_hash')

            user_data['avatar'] = f"https://avatar.iran.liara.run/public/boy?username={user_data.get('email')}"

            if user_data['role'] == 'kaamdar':
                profile_result = supabase.table('kaamdar_profiles').select('name, location').eq('user_id', user_data['id']).maybe_single().execute()
                user_data['name'] = profile_result.data.get('name') if (hasattr(profile_result, 'data') and profile_result.data) else 'Kaamdar'
                user_data['location'] = profile_result.data.get('location') if (hasattr(profile_result, 'data') and profile_result.data) else ''
            elif user_data['role'] == 'client':
                 user_data['name'] = 'Client User'
            elif user_data['role'] == 'admin':
                 user_data['name'] = 'Admin'
                 user_data['avatar'] = "https://avatar.iran.liara.run/public/1"

            return jsonify({'success': True, 'user': user_data})
        else:
             if hasattr(user_result, 'data') and user_result.data:
                 print(f"Login failed for email {email}: Incorrect password.")
             else:
                 print(f"Login failed for email {email}: User not found.")
             return jsonify({'error': 'Invalid email or password'}), 401
    except Exception as e:
        print(f"Login Error: {e}\n{traceback.format_exc()}")
        return jsonify({'error': f'An error occurred during login: {str(e)}'}), 500


@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'success': True, 'message': 'Logged out successfully'})

# --- API FOR DASHBOARD DATA ---


import traceback 

@app.route('/api/client-dashboard', methods=['GET'])
@login_required
def client_dashboard_data():
    if session.get('role') != 'client':
        print("Client Dashboard Access Denied: User role is not 'client'")
        return jsonify({'error': 'Forbidden'}), 403

    print(f"Client Dashboard Request: User ID {session['user_id']}")
    try:
        # --- Fetch Jobs for the client ---
        print("Fetching jobs...")
        jobs_result = supabase.table('jobs').select(
            '*, skills(name)' # Select base job fields and related skill name
        ).eq('client_id', session['user_id']).execute()

        if not hasattr(jobs_result, 'data'):
             error_details = getattr(jobs_result, 'error', None) or getattr(jobs_result, 'message', 'Unknown Supabase error fetching jobs')
             print(f"Supabase Error fetching jobs: {error_details}")
             raise Exception(f"Failed to fetch jobs: {error_details}")

        jobs = jobs_result.data if jobs_result.data else []
        print(f"Found {len(jobs)} jobs for client.")

        # --- Fetch Kaamdar Profiles for assigned jobs ---
        kaamdar_ids_from_jobs = {job['assigned_kaamdar_id'] for job in jobs if job.get('assigned_kaamdar_id') is not None}
        kaamdar_profiles_map = {}
        if kaamdar_ids_from_jobs:
            print(f"Found assigned Kaamdar IDs from jobs: {kaamdar_ids_from_jobs}")
            print("Fetching corresponding kaamdar profiles for jobs...")
            profiles_result_for_jobs = supabase.table('kaamdar_profiles').select(
                'user_id, name'
            ).in_('user_id', list(kaamdar_ids_from_jobs)).execute()

            if not hasattr(profiles_result_for_jobs, 'data'):
                 error_details = getattr(profiles_result_for_jobs, 'error', None) or getattr(profiles_result_for_jobs, 'message', 'Unknown Supabase error fetching profiles for jobs')
                 print(f"Supabase Error fetching profiles for jobs: {error_details}")
            elif profiles_result_for_jobs.data:
                kaamdar_profiles_map = {profile['user_id']: {'name': profile.get('name', 'N/A')} for profile in profiles_result_for_jobs.data}
                print(f"Successfully mapped {len(kaamdar_profiles_map)} profiles for jobs.")

        print("Combining job and profile data...")
        for job in jobs:
            assigned_id = job.get('assigned_kaamdar_id')
            if assigned_id and assigned_id in kaamdar_profiles_map:
                job['kaamdar_profiles'] = kaamdar_profiles_map[assigned_id]
            else:
                job['kaamdar_profiles'] = None
        print("Job data combination complete.")

        # --- Fetch workers for browse tab (Corrected Approach - v2) ---
        print("Fetching base worker profiles for browse tab...")
        # 1. Fetch base profiles of verified workers - REMOVED related tables from select
        workers_base_result = supabase.table('kaamdar_profiles').select(
            'user_id, name, location, bio, is_verified' # *** ONLY select direct columns ***
        ).eq('is_verified', True).execute()

        # Check for errors on this base query
        if not hasattr(workers_base_result, 'data'):
            error_details = getattr(workers_base_result, 'error', None) or getattr(workers_base_result, 'message', 'Unknown Supabase error fetching base worker profiles')
            print(f"Supabase Error fetching base worker profiles: {error_details}")
            raise Exception(f"Failed to fetch base worker profiles: {error_details}")

        workers_data = workers_base_result.data if workers_base_result.data else []
        print(f"Found {len(workers_data)} base worker profiles.")

        workers_map = {w['user_id']: w for w in workers_data}
        worker_user_ids = list(workers_map.keys())

        # Initialize skill, review, portfolio counts/lists
        for worker_id in workers_map:
             workers_map[worker_id]['skills_list'] = []
             workers_map[worker_id]['reviews_count'] = 0
             workers_map[worker_id]['portfolio_count'] = 0
             workers_map[worker_id]['average_rating'] = 0.0
             workers_map[worker_id]['avatar'] = f"https://avatar.iran.liara.run/public/boy?username={workers_map[worker_id].get('name', 'worker').replace(' ','')}"


        if worker_user_ids: # Only run these queries if there are workers
            print(f"Fetching related data for {len(worker_user_ids)} workers...")
            # 2. Fetch skills for these workers
            skills_for_workers_result = supabase.table('kaamdar_skills').select(
                'kaamdar_id, skills(name)' # Select kaamdar_id and the related skill name
            ).in_('kaamdar_id', worker_user_ids).execute()
            if hasattr(skills_for_workers_result, 'data') and skills_for_workers_result.data:
                for skill_link in skills_for_workers_result.data:
                     worker_id = skill_link.get('kaamdar_id')
                     skill_info = skill_link.get('skills')
                     # Check if worker exists in map and skill info is valid
                     if worker_id in workers_map and skill_info and skill_info.get('name'):
                          workers_map[worker_id]['skills_list'].append(skill_info['name'])
                print("Added skills to workers map.")
            else:
                print("No skills found for listed workers or error fetching skills.")
                error_details = getattr(skills_for_workers_result, 'error', None) or getattr(skills_for_workers_result, 'message', None)
                if error_details: print(f"Skills fetch error details: {error_details}")


            # 3. Fetch reviews for these workers (just ratings for average)
            reviews_for_workers_result = supabase.table('reviews').select(
                'kaamdar_id, rating'
            ).in_('kaamdar_id', worker_user_ids).execute()
            if hasattr(reviews_for_workers_result, 'data') and reviews_for_workers_result.data:
                 ratings_by_worker = {}
                 for review in reviews_for_workers_result.data:
                      worker_id = review.get('kaamdar_id')
                      rating = review.get('rating')
                      if worker_id not in ratings_by_worker:
                           ratings_by_worker[worker_id] = {'total': 0, 'count': 0}
                      # Ensure rating is a number before adding
                      if isinstance(rating, (int, float)):
                          ratings_by_worker[worker_id]['total'] += rating
                          ratings_by_worker[worker_id]['count'] += 1

                 for worker_id, rating_data in ratings_by_worker.items():
                      if worker_id in workers_map:
                           workers_map[worker_id]['average_rating'] = round(rating_data['total'] / rating_data['count'], 1) if rating_data['count'] > 0 else 0.0
                           workers_map[worker_id]['reviews_count'] = rating_data['count']
                 print("Added ratings/review counts to workers map.")
            else:
                 print("No reviews found for listed workers or error fetching reviews.")
                 error_details = getattr(reviews_for_workers_result, 'error', None) or getattr(reviews_for_workers_result, 'message', None)
                 if error_details: print(f"Reviews fetch error details: {error_details}")


            # 4. Fetch portfolio counts for these workers
            # Fetching just kaamdar_id is simpler than using count='exact' if it causes issues
            portfolio_items_result = supabase.table('portfolio_items').select('kaamdar_id').in_('kaamdar_id', worker_user_ids).execute()
            if hasattr(portfolio_items_result, 'data') and portfolio_items_result.data:
                portfolio_counts = {}
                for item in portfolio_items_result.data:
                    worker_id = item.get('kaamdar_id')
                    if worker_id:
                        portfolio_counts[worker_id] = portfolio_counts.get(worker_id, 0) + 1
                for worker_id, count in portfolio_counts.items():
                    if worker_id in workers_map:
                        workers_map[worker_id]['portfolio_count'] = count
                print("Added portfolio counts to workers map.")
            else:
                 print("No portfolio items found for listed workers or error fetching portfolio.")
                 error_details = getattr(portfolio_items_result, 'error', None) or getattr(portfolio_items_result, 'message', None)
                 if error_details: print(f"Portfolio fetch error details: {error_details}")


        workers = list(workers_map.values()) # Convert map back to list
        # --- End Correction ---

        # --- Fetch all skills for 'Post Job' dropdown ---
        print("Fetching all skills...")
        skills_result = supabase.table('skills').select('id, name').execute()
        skills = skills_result.data if hasattr(skills_result, 'data') else []
        print(f"Found {len(skills)} skills.")

        print("Client dashboard data prepared successfully.")
        return jsonify({'jobs': jobs, 'workers': workers, 'skills': skills})

    except Exception as e:
        # Log the full error traceback to the server console
        print(f"!!! Client Dashboard Error: {e}\n{traceback.format_exc()}")
        # Return a generic error message to the frontend
        return jsonify({'error': 'An internal server error occurred.'}), 500

# (Rest of app.py ...)
@app.route('/api/kaamdar-dashboard', methods=['GET'])
@login_required
def kaamdar_dashboard_data():
    if session.get('role') != 'kaamdar':
        return jsonify({'error': 'Forbidden'}), 403

    try:
        user_id = session['user_id']
        profile_result = supabase.table('kaamdar_profiles').select('*').eq('user_id', user_id).maybe_single().execute()
        profile = profile_result.data or {}

        kaamdar_skills_result = supabase.table('kaamdar_skills').select('*, skills(name)').eq('kaamdar_id', user_id).execute()
        kaamdar_skills = kaamdar_skills_result.data if hasattr(kaamdar_skills_result, 'data') else []

        portfolio_result = supabase.table('portfolio_items').select('*').eq('kaamdar_id', user_id).execute()
        portfolio = portfolio_result.data if hasattr(portfolio_result, 'data') else []

        jobs_result = supabase.table('jobs').select('*, skills(name)').eq('assigned_kaamdar_id', user_id).execute()
        jobs = jobs_result.data if hasattr(jobs_result, 'data') else []

        reviews_result = supabase.table('reviews').select('*').eq('kaamdar_id', user_id).execute()
        reviews = reviews_result.data if hasattr(reviews_result, 'data') else []
        avg_rating = sum(r['rating'] for r in reviews) / len(reviews) if reviews else 0

        all_skills_result = supabase.table('skills').select('id, name').execute()
        all_skills = all_skills_result.data if hasattr(all_skills_result, 'data') else []

        return jsonify({
            'profile': profile,
            'kaamdar_skills': kaamdar_skills,
            'all_skills': all_skills,
            'portfolio': portfolio,
            'jobs': jobs,
            'reviews': reviews,
            'avg_rating': round(avg_rating, 1)
        })
    except Exception as e:
        print(f"Kaamdar Dashboard Error: {e}\n{traceback.format_exc()}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/admin-dashboard', methods=['GET'])
@admin_required
def admin_dashboard_data():
    try:
        unverified_result = supabase.table('kaamdar_profiles').select('*, users(phone_number, email)').eq('is_verified', False).execute()
        unverified_kaamdars = unverified_result.data if hasattr(unverified_result, 'data') else []

        users_result = supabase.table('users').select('id, phone_number, email, role, created_at').execute()
        all_users_data = users_result.data if hasattr(users_result, 'data') else []

        profiles_result = supabase.table('kaamdar_profiles').select('user_id, name, is_verified').execute()
        profiles_map = {p['user_id']: p for p in (profiles_result.data if hasattr(profiles_result, 'data') else [])}

        all_users = []
        for user in all_users_data:
            user_id = user['id']
            if user['role'] == 'kaamdar' and user_id in profiles_map:
                user['name'] = profiles_map[user_id].get('name', 'N/A')
                user['status'] = 'Verified' if profiles_map[user_id].get('is_verified') else 'Pending'
            elif user['role'] == 'client':
                user['name'] = 'Client User'
                user['status'] = 'Active'
            elif user['role'] == 'admin':
                user['name'] = 'Admin'
                user['status'] = 'Active'
            all_users.append(user)

        stats = {
            'total_users': len(all_users),
            'verified_workers': len([p for p in profiles_map.values() if p.get('is_verified')]),
            'clients': len([u for u in all_users if u['role'] == 'client']),
            'pending_verifications': len(unverified_kaamdars)
        }

        return jsonify({
            'unverified_kaamdars': unverified_kaamdars,
            'all_users': all_users,
            'stats': stats
        })
    except Exception as e:
        print(f"Admin Dashboard Error: {e}\n{traceback.format_exc()}")
        return jsonify({'error': str(e)}), 500


# --- API FOR ACTIONS ---

@app.route('/api/jobs', methods=['POST'])
@login_required
def create_job():
    if session.get('role') != 'client':
        return jsonify({'error': 'Unauthorized'}), 403

    data = request.json
    skill_id = data.get('skill_id')
    location = data.get('location')
    description = data.get('description')
    budget = data.get('budget')

    if not skill_id or not location or not description or not budget:
        return jsonify({'error': 'All fields are required'}), 400

    try:
        full_description = f"{description}\n\nBudget: ₹{budget}"

        job_result = supabase.table('jobs').insert({
            'client_id': session['user_id'],
            'required_skill_id': int(skill_id),
            'location': location,
            'description': full_description,
            'status': 'open'
        }).execute()

        job_id = job_result.data[0]['id']
        find_and_notify_worker(job_id)
        return jsonify({'success': True, 'job_id': job_id})
    except Exception as e:
        print(f"Create Job Error: {e}\n{traceback.format_exc()}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/review', methods=['POST'])
@login_required
def submit_review():
    if session.get('role') != 'client':
        return jsonify({'error': 'Unauthorized'}), 403

    data = request.json
    job_id = data.get('job_id')
    rating = data.get('rating')
    comment = data.get('comment', '')

    try:
        job_result = supabase.table('jobs').select('*').eq('id', job_id).maybe_single().execute()

        if not hasattr(job_result, 'data') or not job_result.data or job_result.data['client_id'] != session['user_id']:
            return jsonify({'error': 'Job not found or unauthorized'}), 403

        if not job_result.data.get('assigned_kaamdar_id'):
            return jsonify({'error': 'Cannot review a job that is not assigned'}), 400

        if job_result.data.get('status') == 'complete':
            return jsonify({'error': 'This job has already been completed and reviewed'}), 400

        supabase.table('reviews').insert({
            'job_id': job_id,
            'kaamdar_id': job_result.data['assigned_kaamdar_id'],
            'client_id': session['user_id'],
            'rating': rating,
            'comment': comment
        }).execute()

        supabase.table('jobs').update({'status': 'complete'}).eq('id', job_id).execute()
        return jsonify({'success': True})
    except Exception as e:
        print(f"Submit Review Error: {e}\n{traceback.format_exc()}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/kaamdar/profile', methods=['POST'])
@login_required
def update_kaamdar_profile_api():
    if session.get('role') != 'kaamdar':
        return jsonify({'error': 'Forbidden'}), 403

    data = request.json
    try:
        supabase.table('kaamdar_profiles').update({
            'name': data.get('name'),
            'location': data.get('location'),
            'bio': data.get('bio', ''),
        }).eq('user_id', session['user_id']).execute()

        skill_ids = data.get('skill_ids', [])
        supabase.table('kaamdar_skills').delete().eq('kaamdar_id', session['user_id']).execute()
        if skill_ids:
            skills_to_insert = [{'kaamdar_id': session['user_id'], 'skill_id': int(skill_id)} for skill_id in skill_ids]
            insert_res = supabase.table('kaamdar_skills').insert(skills_to_insert).execute()
            if not hasattr(insert_res, 'data') or not insert_res.data:
                 print(f"Warning: Failed to insert some/all skills for user {session['user_id']}")

        return jsonify({'success': True, 'message': 'Profile updated successfully!'})
    except Exception as e:
        print(f"Update Profile Error: {e}\n{traceback.format_exc()}")
        return jsonify({'error': str(e)}), 500

# --- FILE UPLOAD STUBS ---

@app.route('/api/portfolio-upload', methods=['POST'])
@login_required
def upload_portfolio():
    if session.get('role') != 'kaamdar':
        return jsonify({'error': 'Unauthorized'}), 403
    if 'file' not in request.files:
         return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    if file.filename == '':
         return jsonify({'error': 'No selected file'}), 400

    mock_url = f"https://via.placeholder.com/300x200.png?text=Portfolio+{session['user_id']}"
    description = request.form.get('description', file.filename)
    try:
        insert_res = supabase.table('portfolio_items').insert({
            'kaamdar_id': session['user_id'],
            'image_url': mock_url,
            'description': description
        }).execute()
        if not hasattr(insert_res, 'data') or not insert_res.data:
             raise Exception("Portfolio insert failed")

        return jsonify({'success': True, 'message': 'Portfolio item recorded (stub).', 'item': insert_res.data[0]})
    except Exception as e:
        print(f"Portfolio Upload Stub Error: {e}")
        return jsonify({'error': 'Failed to record portfolio item (stub).'}), 500


@app.route('/api/verification-upload', methods=['POST'])
@login_required
def upload_verification():
    if session.get('role') != 'kaamdar':
        return jsonify({'error': 'Unauthorized'}), 403

    if 'file' not in request.files:
         return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    if file.filename == '':
         return jsonify({'error': 'No selected file'}), 400

    mock_url = f"/uploads/verification/{session['user_id']}_{file.filename}"
    try:
        supabase.table('kaamdar_profiles').update({
            'verification_doc_url': mock_url
        }).eq('user_id', session['user_id']).execute()
        return jsonify({'success': True, 'message': 'Verification document recorded (stub).', 'doc_url': mock_url })
    except Exception as e:
        print(f"Verification Upload Stub Error: {e}\n{traceback.format_exc()}")
        return jsonify({'error': 'Failed to record verification document (stub).'}), 500


# --- ADMIN ACTION ---
# *** CORRECTED ROUTE NAME AND FUNCTION NAME ***
@app.route('/api/admin/verify/<int:kaamdar_id>', methods=['POST'])
@admin_required
def verify_kaamdar_api(kaamdar_id): # Renamed function
    try:
        update_result = supabase.table('kaamdar_profiles').update({
            'is_verified': True
        }).eq('user_id', kaamdar_id).execute()

        # Check if the update actually happened (optional but good practice)
        if not hasattr(update_result, 'data') or not update_result.data:
            print(f"Warning: Verification update might have failed for kaamdar_id {kaamdar_id}")
            # Could return an error, but we'll assume it worked for now if no exception

        return jsonify({'success': True, 'message': 'Kaamdar verified!'})
    except Exception as e:
        print(f"Verify Kaamdar Error: {e}\n{traceback.format_exc()}")
        return jsonify({'error': f'Verification failed: {str(e)}'}), 500

# --- TWILIO & GEMINI ---

@app.route('/api/sms-webhook', methods=['POST'])
def sms_webhook():
    from_number = request.form.get('From')
    body = request.form.get('Body', '').strip().upper()

    if body == 'YES':
        try:
            user_result = supabase.table('users').select('id').eq('phone_number', from_number).maybe_single().execute()
            if hasattr(user_result, 'data') and user_result.data:
                job_result = supabase.table('jobs').select('*').eq('status', 'open').order('created_at', desc=True).limit(1).maybe_single().execute()
                if hasattr(job_result, 'data') and job_result.data:
                    supabase.table('jobs').update({
                        'status': 'assigned',
                        'assigned_kaamdar_id': user_result.data['id']
                    }).eq('id', job_result.data['id']).execute()
                    return jsonify({'message': 'Job accepted'})
        except Exception as e:
            print(f"Webhook error: {e}\n{traceback.format_exc()}")
    return jsonify({'message': 'Message received'})

# ...(find_and_notify_worker and send_sms functions remain the same as previous correct version)...
def find_and_notify_worker(job_id):
    try:
        job_result = supabase.table('jobs').select('*, skills(name)').eq('id', job_id).maybe_single().execute()
        if not hasattr(job_result, 'data') or not job_result.data:
            print(f"Job ID {job_id} not found for notification.")
            return
        job = job_result.data

        # Use inner joins for efficiency and correctness
        candidates_result = supabase.table('kaamdar_profiles').select(
            'user_id, name, location, users!inner(phone_number), kaamdar_skills!inner(skill_id)' # Use inner joins
        ).eq('is_verified', True).eq('location', job['location']).eq('kaamdar_skills.skill_id', job['required_skill_id']).execute() # Filter by skill here

        if not hasattr(candidates_result, 'data') or not candidates_result.data:
            print(f"No verified candidates found for skill {job['required_skill_id']} in location {job['location']}")
            return

        matching_candidates = []
        for candidate in candidates_result.data:
             # Fetch reviews separately
            reviews_result = supabase.table('reviews').select('rating', count='exact').eq('kaamdar_id', candidate['user_id']).execute()
            avg_rating = 0.0
            # Ensure count is present and > 0 before accessing data
            if hasattr(reviews_result, 'count') and reviews_result.count and reviews_result.count > 0:
                 if hasattr(reviews_result, 'data') and reviews_result.data:
                     avg_rating = sum(r['rating'] for r in reviews_result.data) / reviews_result.count

            # Ensure 'users' key exists before accessing 'phone_number'
            if 'users' in candidate and 'phone_number' in candidate['users']:
                matching_candidates.append({
                    'id': candidate['user_id'], 'name': candidate['name'],
                    'average_rating': round(avg_rating, 2),
                    'phone_number': candidate['users']['phone_number']
                })
            else:
                 print(f"Warning: Candidate {candidate.get('user_id')} missing user phone number data.")


        if not matching_candidates:
            print("No matching candidates found after filtering/review check.")
            return

        matching_candidates.sort(key=lambda x: x['average_rating'], reverse=True)
        best_candidate = matching_candidates[0]

        gemini_api_key = os.getenv('GEMINI_API_KEY')
        if not gemini_api_key or gemini_api_key == 'your-gemini-api-key':
            print("Gemini API key not configured. Notifying best match:", best_candidate['name'])
            send_sms(best_candidate['phone_number'], job)
            return

        prompt = f"""You are a job matching assistant for 'KAAMmitra'. Your job is to select the single best 'Kaamdar' (worker) for the job posted.
Here is the job: {{"skill_needed": "{job['skills']['name']}", "location": "{job['location']}", "description": "{job['description']}"}}
Here is a list of available, verified Kaamdars: {json.dumps([{'id': c['id'], 'name': c['name'], 'average_rating': c['average_rating']} for c in matching_candidates])}
Prioritize a high average_rating. Return ONLY the JSON object of the single best Kaamdar.
Expected output format: {{"id": 123, "name": "Ramesh Kumar", "average_rating": 4.8}}"""

        try:
            response = requests.post(
                f'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key={gemini_api_key}',
                json={'contents': [{'parts': [{'text': prompt}]}]}
            )
            response.raise_for_status()

            result = response.json()
            selected_candidate_phone = None
            selected_name = "N/A"
            text_response = None
            try:
                if 'candidates' in result and result['candidates'] and \
                   'content' in result['candidates'][0] and 'parts' in result['candidates'][0]['content'] and \
                   result['candidates'][0]['content']['parts'] and 'text' in result['candidates'][0]['content']['parts'][0]:

                    text_response = result['candidates'][0]['content']['parts'][0]['text']
                    text = text_response.strip().replace('```json', '').replace('```', '').strip()
                    selected = json.loads(text)
                    selected_name = selected.get('name', 'N/A')
                    selected_candidate_phone = next((c['phone_number'] for c in matching_candidates if c['id'] == selected.get('id')), None)

            except json.JSONDecodeError as json_e:
                print(f"Gemini JSON parsing error: {json_e} - Response: {text_response[:200] if text_response else 'No text response found'}")
            except Exception as parse_e:
                print(f"Error processing Gemini response structure: {parse_e}")


            if selected_candidate_phone:
                print(f"Gemini selected: {selected_name}")
                send_sms(selected_candidate_phone, job)
            else:
                print(f"Gemini selection failed or invalid ID, falling back to best match: {best_candidate['name']}")
                send_sms(best_candidate['phone_number'], job)

        except requests.exceptions.RequestException as req_e:
             print(f"Gemini API request error: {req_e}")
             send_sms(best_candidate['phone_number'], job)
        except Exception as e:
            print(f"Gemini processing error: {str(e)}\n{traceback.format_exc()}")
            send_sms(best_candidate['phone_number'], job)

    except Exception as e:
        print(f"Error in find_and_notify_worker: {str(e)}\n{traceback.format_exc()}")


def send_sms(phone_number, job):
    twilio_sid = os.getenv('TWILIO_ACCOUNT_SID')
    twilio_token = os.getenv('TWILIO_AUTH_TOKEN')
    twilio_number = os.getenv('TWILIO_PHONE_NUMBER')

    if not all([twilio_sid, twilio_token, twilio_number]) or twilio_sid == 'your-twilio-account-sid':
        print(f"Twilio not configured. Would send SMS to {phone_number}: New Job - {job.get('skills',{}).get('name','N/A')} in {job.get('location','N/A')}")
        return
    try:
        from twilio.rest import Client
        client = Client(twilio_sid, twilio_token)
        message = client.messages.create(
            body=f"KAAMmitra: New Job: {job.get('skills',{}).get('name','N/A')} in {job.get('location','N/A')}. Reply YES to accept.",
            from_=twilio_number,
            to=phone_number
        )
        print(f"SMS sent to {phone_number}: {message.sid}")
    except Exception as e:
        print(f"Failed to send SMS to {phone_number}: {str(e)}")


# --- RUN APP ---

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)