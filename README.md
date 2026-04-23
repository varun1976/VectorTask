# VectorTask - MERN Task Management System

VectorTask is a high-performance, real-time project management application built with the MERN stack (MongoDB, Express, React, Node.js). Designed with architectural precision and a premium user experience, it enables teams to collaborate seamlessly with instant synchronization across all interfaces.

## 🚀 Key Features

### 📡 Real-Time Synchronization (Socket.IO)
- **Instant Updates**: Tasks, projects, and activities sync across all connected clients without page refreshes.
- **Project-Based Rooms**: Efficient event broadcasting ensuring users only receive updates for projects they belong to.
- **Live Notifications**: Real-time alerts for assignments, comments, and project updates.

### 📋 Task Ecosystem & Kanban
- **Advanced Kanban**: Interactive drag-and-drop board for intuitive status management.
- **Task Lifecycle**: Detailed task views including descriptions, priorities, deadlines, and assignment tracking.
- **Comment System**: Real-time discussion threads on individual tasks.

### 🕵️ Global Audit Trail
- **Activity Logs**: Comprehensive history of every action taken within the workspace.
- **Entity Highlighting**: Automatic blue highlighting for project and task names within logs for better scannability.
- **Admin Visibility**: Global administrators can monitor activity across all system projects.

### 📊 Dynamic Analytics
- **Workspace Metrics**: Real-time calculation of Total Active, Due Today, and Completed tasks.
- **Filter-Aware Stats**: Metrics dynamically update based on your active filters (Project, Priority, Status).

### 🔍 Unified Search & Navigation
- **Global Search**: Live search dropdown in the header to find projects and tasks instantly.
- **Contextual Help**: Integrated tips system for onboarding and feature discovery.
- **Premium UI**: Sleek, modern design with custom scrollbars, micro-animations, and a cohesive indigo color palette.

---

## 📂 Project Structure

### Backend
- `controllers/`: Business logic for Auth, Projects, Tasks, Notifications, and Search.
- `models/`: Mongoose schemas for Users, Projects, Tasks, Activities, and Notifications.
- `routes/`: API endpoint definitions with JWT protection.
- `utils/`: Utilities like the centralized Activity Logger.
- `middleware/`: Authentication and role-based access control.

### Frontend
- `pages/`: Core views including Dashboard, Kanban, Tasks, Projects, and Settings.
- `components/`: Reusable UI components like the Global Activity Panel, Notification Center, and TopHeader.
- `context/`: Global state management for Authentication.
- `socket.js`: Centralized Socket.IO configuration.

---

## 🛠️ Technical Stack

- **Frontend**: React, Vite, Tailwind CSS, Lucide React, Framer Motion (animations).
- **Backend**: Node.js, Express.
- **Database**: MongoDB (Mongoose).
- **Real-Time**: Socket.IO.
- **Authentication**: JWT (JSON Web Tokens) with Cookie-based storage.

---

## ⚙️ Setup & Installation

### Prerequisites
- Node.js (v16+)
- MongoDB (Local or Atlas)

### 1. Backend Setup
```bash
cd backend
npm install
# Create a .env file with:
# MONGO_URI=your_mongodb_uri
# JWT_SECRET=your_secret_key
# PORT=5000
npm start
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

The application will be available at `http://localhost:5173`.

---

## 🎨 UI/UX Philosophy
VectorTask prioritizes **Architectural Clarity**. Every element is designed to reduce cognitive load while providing maximum information density. The use of vibrant indigo highlights against a clean slate-50 background creates a premium, professional environment for high-performance teams.
