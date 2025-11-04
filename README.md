# KAAMmitra - Your Work Friend

A mobile-first platform connecting skilled workers (Kaamdars) with clients for home services like plumbing, painting, electrical work, and more.

## Features

- **Client Portal**: Post jobs, get matched with verified workers, leave reviews
- **Kaamdar Portal**: Receive job alerts via SMS, manage profile and portfolio
- **Admin Dashboard**: Verify Kaamdars manually for trust and safety
- **AI-Powered Matching**: Gemini API selects the best worker based on skills, location, and ratings
- **SMS Notifications**: Twilio integration for real-time job alerts to workers

## Tech Stack

- **Backend**: Python Flask
- **Database**: Supabase (PostgreSQL)
- **Frontend**: HTML5, CSS3, JavaScript (Jinja2 templating)
- **APIs**: Twilio (SMS), Gemini (AI matching), AWS S3 (file storage)

## Setup Instructions

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Configure Environment Variables

Update the `.env` file with your credentials:

```
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=your-twilio-phone-number

GEMINI_API_KEY=your-gemini-api-key

AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_S3_BUCKET=your-s3-bucket-name

FLASK_SECRET_KEY=your-random-secret-key
```

### 3. Database Setup

The Supabase database is already configured and migrated with:
- Users table (clients, kaamdars, admin)
- Skills table (pre-populated with common services)
- Jobs, Reviews, Portfolio tables
- Row Level Security policies

### 4. Run the Application

```bash
python app.py
```

The app will run on `http://localhost:5000`

## Default Admin Credentials

- **Phone**: +919999999999
- **Password**: admin123

**Important**: Change these credentials in production!

## User Roles

### Client
- Register and post jobs
- Get matched with verified Kaamdars
- Review completed work

### Kaamdar (Worker)
- Register with skills and location
- Receive SMS alerts for matching jobs
- Reply "YES" via SMS to accept jobs
- Manage profile and portfolio

### Admin
- Review and verify new Kaamdars
- View verification documents
- Manage platform security

## How It Works

1. **Client posts a job** with service type, location, and description
2. **System finds matching Kaamdars** who are verified and match the skill/location
3. **Gemini AI selects the best match** based on ratings and availability
4. **SMS sent to selected Kaamdar** with job details
5. **Kaamdar replies "YES"** to accept the job
6. **Job marked as assigned** and both parties are connected
7. **Client reviews the work** after completion

## API Endpoints

### Public Routes
- `GET /` - Homepage
- `GET /login` - Login page
- `POST /login` - Login handler
- `GET /register/client` - Client registration
- `POST /register/client` - Client registration handler
- `GET /register/kaamdar` - Kaamdar registration
- `POST /register/kaamdar` - Kaamdar registration handler

### Protected Routes (Require Login)
- `GET /dashboard/client` - Client dashboard
- `GET /dashboard/kaamdar` - Kaamdar dashboard
- `GET /admin/dashboard` - Admin dashboard (admin only)
- `POST /api/jobs` - Create new job (clients)
- `POST /api/review` - Submit review (clients)
- `POST /dashboard/kaamdar/update` - Update profile (kaamdars)
- `POST /admin/verify/<id>` - Verify kaamdar (admin only)

### Webhook Routes
- `POST /api/sms-webhook` - Twilio SMS webhook for "YES" responses

## Mobile-First Design

All pages are fully responsive with:
- Mobile-first CSS media queries
- Touch-friendly buttons and forms
- Optimized layouts for small screens
- Fast loading and minimal dependencies

## Security

- Passwords hashed with Werkzeug
- Row Level Security (RLS) on all database tables
- Session-based authentication
- Admin-verified workers only
- CSRF protection via Flask

## Future Enhancements

- File upload integration with AWS S3
- Voice call support via Twilio IVR
- Real-time chat between clients and workers
- Payment integration
- Worker availability calendar
- Multi-language support

## License

Proprietary - All rights reserved
