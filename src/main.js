import { Client, Users, ID, Databases } from 'node-appwrite';

export default async ({ req, res, log, error }) => {
  // 1. Lấy dữ liệu user từ event body
  const user = req.body;
  const userId = user.$id;
  const email = user.email;

  // 2. Kiểm tra nếu không có email (ví dụ tạo user bằng SĐT) thì bỏ qua
  if (!email) {
    log(`User ${userId} không có email. Bỏ qua.`);
    return res.empty();
  }

  // 3. Khởi tạo Admin Client
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_FUNCTION_ENDPOINT) // Tự động có sẵn
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    .setKey(process.env.APPWRITE_API_KEY);

  const users = new Users(client);
  const databases = new Databases(client);

  try {
    // 4. Tạo Target cho User
    // Chúng ta dùng ID.unique() cho targetId hoặc dùng chính userId để dễ quản lý
    const target = await users.createTarget(
      userId,
      ID.unique(),
      'email', // Provider type
      email,
      undefined, // providerId (để trống nếu dùng mặc định)
      'Default Email Target' // Tên gợi nhớ
    );

    log(`Thành công! Đã tạo Target ${target.$id} cho User ${userId}`);

    // 5. (Optional) Tự động subscribe vào một Topic chung
    // const messaging = new Messaging(client);
    // await messaging.createSubscriber('TOPIC_ID_CUA_BAN', target.$id, userId);
    // 6. Tao notifications document
    const DATABASES_ID = process.env.APPWRITE_DATABASE_ID;
    const USER_TARGET_EMAIL_ID = process.env.APPWRITE_USER_TARGET_EMAIL_ID;
    await databases.createDocument(
        DATABASES_ID,
        USER_TARGET_EMAIL_ID,
        ID.unique(),
        {
            userId,
            emailTargetId: target.$id,
        },
    );

    return res.json({ success: true, targetId: target.$id });
  } catch (err) {
    error(`Lỗi khi tạo Target cho ${userId}: ` + err.message);
    return res.json({ success: false, error: err.message }, 500);
  }
};
