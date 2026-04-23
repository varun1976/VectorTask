const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const Project = require('./models/Project');
const Task = require('./models/Task');

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/taskmanager';

// ─── Seed Data ───────────────────────────────────────────────

const users = [
  { name: 'Alex Chen', email: 'alex@studio.dev', password: 'password123', role: 'Admin' },
  { name: 'Sarah Miller', email: 'sarah@studio.dev', password: 'password123', role: 'Member' },
  { name: 'Jordan King', email: 'jordan@studio.dev', password: 'password123', role: 'Member' },
  { name: 'David Lee', email: 'david@studio.dev', password: 'password123', role: 'Member' },
];

const projectTemplates = [
  {
    title: 'Website Redesign',
    sub: 'Complete frontend overhaul with modern stack',
    badge: 'ACTIVE',
    progress: 65,
    date: 'May 15, 2026',
    status: 'Active',
  },
  {
    title: 'Mobile App MVP',
    sub: 'React Native cross-platform application',
    badge: 'IN REVIEW',
    progress: 42,
    date: 'Jun 01, 2026',
    status: 'Active',
  },
  {
    title: 'API Gateway',
    sub: 'Microservices architecture migration',
    badge: 'ACTIVE',
    progress: 88,
    date: 'Apr 30, 2026',
    status: 'Active',
  },
  {
    title: 'Design System v2',
    sub: 'Unified component library & tokens',
    badge: 'COMPLETED',
    progress: 100,
    date: 'Apr 10, 2026',
    status: 'Completed',
  },
  {
    title: 'Analytics Dashboard',
    sub: 'Real-time data visualization platform',
    badge: 'ON HOLD',
    progress: 20,
    date: 'Jul 20, 2026',
    status: 'On Hold',
  },
];

const taskTemplates = [
  // ── To Do ──
  { title: 'Redesign checkout flow for mobile', column: 'To Do', priority: 'HIGH', description: 'Improve mobile UX for the entire checkout experience' },
  { title: 'Write onboarding email sequence', column: 'To Do', priority: 'MEDIUM', description: 'Create 5-part drip campaign for new signups' },
  { title: 'Set up CI/CD pipeline', column: 'To Do', priority: 'HIGH', description: 'GitHub Actions workflow for staging + production' },
  { title: 'Audit accessibility compliance', column: 'To Do', priority: 'LOW', description: 'WCAG 2.1 AA audit across all public pages' },
  { title: 'Create API documentation', column: 'To Do', priority: 'MEDIUM', description: 'Swagger / OpenAPI spec for all REST endpoints' },

  // ── In Progress ──
  { title: 'API integration for Stripe subscriptions', column: 'In Progress', priority: 'HIGH', description: 'Webhook handlers + recurring billing logic' },
  { title: 'Marketing landing page hero', column: 'In Progress', priority: 'LOW', description: 'A/B test variations for hero section copy' },
  { title: 'Implement dark mode toggle', column: 'In Progress', priority: 'MEDIUM', description: 'System-preference-aware theme switcher' },
  { title: 'Database query optimization', column: 'In Progress', priority: 'HIGH', description: 'Reduce p95 latency on dashboard queries' },
  { title: 'User avatar upload system', column: 'In Progress', priority: 'MEDIUM', description: 'Cloudinary integration for profile images' },

  // ── Done ──
  { title: 'Set up development environment', column: 'Done', priority: 'LOW', description: 'Docker compose + env setup documentation' },
  { title: 'User interview analysis', column: 'Done', priority: 'MEDIUM', description: 'Synthesize findings from 12 beta interviews' },
  { title: 'Fix login redirect bug', column: 'Done', priority: 'HIGH', description: 'Users were being sent to 404 after OAuth' },
  { title: 'Design token migration', column: 'Done', priority: 'LOW', description: 'Migrated CSS variables to new design system' },
  { title: 'Implement JWT cookie auth', column: 'Done', priority: 'HIGH', description: 'Replaced localStorage with HTTP-only cookies' },
];


// ─── Helper ──────────────────────────────────────────────────

function randomDate(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + Math.floor(Math.random() * daysAhead));
  return d;
}

function formatDate(d) {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ─── Main ────────────────────────────────────────────────────

const seed = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Project.deleteMany({});
    await Task.deleteMany({});
    console.log('🗑️  Cleared existing data');

    // Create users
    const createdUsers = await User.create(users);
    const admin = createdUsers[0];
    console.log(`👥 Created ${createdUsers.length} users`);
    console.log(`   Admin login → email: ${admin.email} / password: password123`);

    // Create projects (owned by admin, members = all users with roles)
    const createdProjects = [];
    for (const tmpl of projectTemplates) {
      const membersList = [
        { user: admin._id, role: 'Admin' },
        ...createdUsers.slice(1).map(u => ({ user: u._id, role: 'Member' }))
      ];
      const project = await Project.create({
        ...tmpl,
        owner: admin._id,
        members: membersList,
      });
      createdProjects.push(project);
    }
    console.log(`📁 Created ${createdProjects.length} projects`);

    // Create tasks (spread across projects, assigned to random users)
    const createdTasks = [];
    for (let i = 0; i < taskTemplates.length; i++) {
      const tmpl = taskTemplates[i];
      const project = createdProjects[i % createdProjects.length];
      const assignee = pick(createdUsers);
      const deadline = tmpl.column === 'Done' ? randomDate(-10) : randomDate(30);

      const task = await Task.create({
        title: tmpl.title,
        description: tmpl.description,
        project: project._id,
        assignee: assignee._id,
        column: tmpl.column,
        priority: tmpl.priority,
        status: tmpl.column,
        date: formatDate(deadline),
        deadline: deadline,
        position: i,
        comments: tmpl.column !== 'To Do' ? [{
          user: admin._id,
          message: `Initial review on "${tmpl.title}" — looking good so far.`,
          timestamp: new Date(),
        }] : [],
      });
      createdTasks.push(task);
    }
    console.log(`✅ Created ${createdTasks.length} tasks`);

    // Summary
    console.log('\n════════════════════════════════════════════');
    console.log('  SEED COMPLETE — Database is ready!');
    console.log('════════════════════════════════════════════');
    console.log(`  Users:    ${createdUsers.length}`);
    console.log(`  Projects: ${createdProjects.length}`);
    console.log(`  Tasks:    ${createdTasks.length}`);
    console.log('');
    console.log('  Login with:');
    console.log(`    Email:    ${admin.email}`);
    console.log('    Password: password123');
    console.log('════════════════════════════════════════════\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seed failed:', error.message);
    process.exit(1);
  }
};

seed();
