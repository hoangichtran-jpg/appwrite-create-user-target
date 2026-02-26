import { Client, Users, ID, Databases, Query } from 'node-appwrite';

export default async ({ req, res, log, error }) => {
  const user = req.body;
  const userId = user.$id;
  const email = user.email;

  if (!email) {
    log(`User ${userId} không có email. Bỏ qua.`);
    return res.empty();
  }

  const client = new Client()
    .setEndpoint(process.env.APPWRITE_FUNCTION_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setKey(process.env.APPWRITE_API_KEY);

  const users = new Users(client);
  const databases = new Databases(client);

  let targetId;

  try {
    // 1. Cố gắng tạo Target
    try {
      const target = await users.createTarget(
        userId,
        ID.unique(),
        'email',
        email,
        undefined,
        'Default Email Target'
      );
      targetId = target.$id;
      log(`Tạo mới Target thành công: ${targetId}`);
    } catch (targetErr) {
      // Nếu lỗi 409 (đã tồn tại), ta đi tìm cái ID đã có đó
      if (targetErr.code === 409) {
        log(`Target đã tồn tại, đang lấy lại ID...`);
        const existing = await users.listTargets(userId);
        targetId = existing.targets.find(t => t.identifier === email)?.$id;
      } else {
        throw targetErr; // Nếu là lỗi khác thì mới báo động
      }
    }

    // 2. Cố gắng tạo bản ghi Database
    if (targetId) {
      try {
        await databases.createDocument(
          process.env.APPWRITE_DATABASE_ID,
          process.env.APPWRITE_USER_TARGET_EMAIL_ID,
          ID.unique(),
          {
            userId: userId,
            emailTargetId: targetId,
          }
        );
        log(`Lưu DB thành công.`);
      } catch (dbErr) {
        if (dbErr.code === 409) {
          log(`Bản ghi DB đã tồn tại, bỏ qua.`);
        } else {
          error(`Lỗi DB: ${dbErr.message}`);
        }
      }
    }

    return res.json({ success: true, targetId });

  } catch (err) {
    error(`Lỗi tổng thể: ${err.message}`);
    return res.json({ success: false, error: err.message }, 500);
  }
};
