const User = require('../../models/User');
const Profile = require('../../models/Profile');

const seedUsers = async () => {
  const users = [
    {
      name: 'Admin PlayNEX',
      email: 'admin@playnex.vn',
      password: 'Password123!',
      phone: '0901234567',
      role: 'admin',
      isActive: true,
    },
    {
      name: 'Chủ Sân Nam Sport',
      email: 'owner.nam@playnex.vn',
      password: 'Password123!',
      phone: '0912345678',
      role: 'owner',
      isActive: true,
    },
    {
      name: 'Chủ Sân Lan Pickleball',
      email: 'owner.lan@playnex.vn',
      password: 'Password123!',
      phone: '0923456789',
      role: 'owner',
      isActive: true,
    },
    {
      name: 'Nguyễn Văn Dũng',
      email: 'player.dung@gmail.com',
      password: 'Password123!',
      phone: '0934567890',
      role: 'player',
      isActive: true,
    },
    {
      name: 'Trần Quang Minh',
      email: 'player.minh@gmail.com',
      password: 'Password123!',
      phone: '0945678901',
      role: 'player',
      isActive: true,
    },
  ];

  const createdUsers = [];
  for (const item of users) {
    let existing = await User.findOne({ email: item.email });
    if (!existing) {
      existing = await User.create(item);
      console.log(`[Seed] Đã tạo User: ${item.email} (${item.role})`);
    } else {
      console.log(`[Seed] User đã tồn tại: ${item.email}`);
    }

    await Profile.findOneAndUpdate(
      { user_id: existing._id },
      {
        $setOnInsert: {
          user_id: existing._id,
          full_name: item.name,
          phone: item.phone,
          role: item.role,
          address: 'Hồ Chí Minh',
          interests: item.role === 'player' ? ['Bóng đá', 'Cầu lông', 'Pickleball'] : [],
        },
      },
      { upsert: true, new: true }
    );

    createdUsers.push(existing);
  }

  return createdUsers;
};

module.exports = seedUsers;
