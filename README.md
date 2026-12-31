# CampusConnect – College OD Management System

## 1. Overview

CampusConnect is a centralized On-Duty (OD) management system designed to simplify and organize the college OD request process through a role-based platform.

The application provides a digital workflow for submitting, reviewing, verifying and approving OD requests.

## 2. Problem Statement

Traditional OD management often involves manual paperwork and scattered records. This makes it difficult to track requests, verify information and manage approvals efficiently.

CampusConnect aims to bring these activities into one centralized platform.

## 3. Key Features

- Online OD request submission
- Faculty review and verification of requests
- Management approval and rejection
- Role-based access for different users
- Centralized OD request tracking
- Supabase integration for data management

## 4. Workflow

1. An OD request is submitted through the platform.
2. Faculty reviews and verifies the submitted request.
3. Management makes the final approval or rejection decision.
4. The request status is updated accordingly.

## 5. Technology Stack

| Technology | Purpose |
|---|---|
| React | User interface |
| TypeScript | Application development |
| Vite | Development server and build tool |
| Supabase | Database and backend services |
| CSS | Styling |
| Google Gemini API | AI-related functionality |

## 6. Project Structure

```text
campus-connect-project/
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── types/
│   └── supabaseClient.js
│
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## 7. Prerequisites

To run the project locally, you need:

- Node.js
- npm
- Git

## 8. Installation and Setup

### Step 1: Clone the repository

```bash
git clone https://github.com/MJS1619/campus-connect-project.git
```

### Step 2: Open the project folder

```bash
cd campus-connect-project
```

### Step 3: Install dependencies

```bash
npm install
```

### Step 4: Start the development server

```bash
npm run dev
```

Open the local URL displayed in your terminal to access the application.

## 9. Environment Configuration

The project includes an `.env.example` file containing placeholder configuration values.

- Google Gemini API configuration is managed through Google AI Studio's Secrets settings when running in that environment.
- The application also uses Supabase for database connectivity.
- Never commit actual API secrets, passwords or private credentials to GitHub.

## 10. Build

To create a production build, run:

```bash
npm run build
```

The generated production files are placed in the `dist` folder.

## 11. Database

CampusConnect uses Supabase for database management and application data.

Database access should be protected using appropriate Row Level Security (RLS) policies.

---

**CampusConnect – Simplifying College OD Management Through a Centralized Digital Platform.**
