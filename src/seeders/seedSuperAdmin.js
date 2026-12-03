const bcrypt = require('bcryptjs');
const { AdminUser } = require('../models');

const seedSuperAdmin = async () => {
  const email = (process.env.DEFAULT_SUPERADMIN_EMAIL || '').toLowerCase().trim();
  const rawPassword = (process.env.DEFAULT_SUPERADMIN_PASSWORD || '').trim();

  if (!email || !rawPassword) {
    console.warn('⚠️ Skipping Super Admin seeder: DEFAULT_SUPERADMIN_EMAIL and DEFAULT_SUPERADMIN_PASSWORD must be set in .env');
    return;
  }

  const existing = await AdminUser.findOne({ where: { email } });

  if (!existing) {
    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const superAdmin = await AdminUser.create({
      full_name: 'Ahmed Sayed (Super Admin)',
      email,
      password_hash: passwordHash,
      role: 'super_admin',
      preferred_lang: 'ar',
      is_active: true,
    });
    console.log(` Default Super Admin seeded: ${superAdmin.email}`);
  } else {
    console.log(`ℹ️ Super Admin already exists: ${existing.email}`);
  }
};

module.exports = seedSuperAdmin;
