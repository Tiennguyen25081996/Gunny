import { describe, it, expect } from 'vitest';
import { AuthStore, sanitizeDisplayName, validatePassword, validateUsername } from '../server/authCore.mjs';

describe('AuthStore & Security Anti-Attack Hardening', () => {
  it('kiểm tra validate username, mật khẩu mạnh, chống XSS displayName & CAPTCHA dùng 1 lần', () => {
    expect(validateUsername('ab').ok).toBe(false);
    expect(validateUsername('admin<script>').ok).toBe(false);
    expect(validateUsername('__proto__').ok).toBe(false);
    expect(validateUsername('Gunner_2026').ok).toBe(true);

    expect(validatePassword('1234567', 'gunner').ok).toBe(false);
    expect(validatePassword('12345678', 'gunner').ok).toBe(false);
    expect(validatePassword('gunner123', 'gunner123').ok).toBe(false);
    expect(validatePassword('MatKhau99', 'gunner').ok).toBe(true);

    expect(sanitizeDisplayName('<script>alert(1)</script>')).toBe('scriptalert(1)/s');

    const store = new AuthStore({ storagePath: null });
    const cap = store.createCaptcha();
    const nums = cap.question.match(/(\d+)\s*\+\s*(\d+)/);
    const ans = String(Number(nums![1]) + Number(nums![2]));

    // Sai đáp án bị từ chối
    expect(store.verifyCaptcha(cap.captchaToken, '999').ok).toBe(false);
    // Đúng đáp án được chấp nhận
    expect(store.verifyCaptcha(cap.captchaToken, ans).ok).toBe(true);
    // Dùng lại lần 2 bị chặn (chống replay attack)
    expect(store.verifyCaptcha(cap.captchaToken, ans).ok).toBe(false);
  });

  it('bảo mật đăng ký, hash scrypt, chống Brute-force (429), thu hồi token khi logout & chống User Enumeration', () => {
    const store = new AuthStore({ storagePath: null, requireCaptcha: false, maxLoginAttempts: 5 });

    const reg = store.register(
      {
        username: 'GunnerPro1',
        displayName: 'Xạ Thủ Một',
        password: 'SecretPass123',
        preferredTeam: 2,
        starterWeaponId: 'boomerang'
      },
      '10.0.0.5'
    );
    expect(reg.ok).toBe(true);
    expect(reg.status).toBe(201);
    expect(reg.user?.level).toBe(1);
    expect(reg.user?.exp).toBe(0);
    expect(reg.user?.expToNext).toBe(100);
    expect(reg.user?.gold).toBe(5000);
    expect(reg.user?.preferredTeam).toBe(2);
    expect(reg.sessionToken).toBeTruthy();

    // Cộng EXP phía Server -> tự động thăng cấp Lv.1 -> Lv.2 và cộng thưởng Vàng + tăng CP
    const lvRes = store.grantExp(reg.user!.accountId, 140);
    expect(lvRes?.oldLevel).toBe(1);
    expect(lvRes?.level).toBe(2);
    expect(lvRes?.exp).toBe(40);
    expect(lvRes?.rewardGold).toBe(600);
    expect(lvRes?.user.gold).toBe(5600);
    expect(lvRes?.user.stats.cp).toBeGreaterThan(reg.user!.stats.cp);

    // Không cho tạo trùng username khác hoa/thường
    const dup = store.register(
      { username: 'gunnerpro1', password: 'SecretPass123' },
      '10.0.0.6'
    );
    expect(dup.ok).toBe(false);
    expect(dup.status).toBe(409);

    // Sai mật khẩu 4 lần vẫn trả thông báo chung (chống User Enumeration)
    for (let i = 0; i < 4; i++) {
      const fail = store.login({ username: 'GunnerPro1', password: 'WrongPass1' }, '10.0.0.9');
      expect(fail.ok).toBe(false);
      expect(fail.status).toBe(401);
      expect(fail.message).toBe('Sai tên đăng nhập hoặc mật khẩu!');
    }
    // Lần thứ 5 kích hoạt khóa Brute-Force (429)
    const locked = store.login({ username: 'GunnerPro1', password: 'WrongPass1' }, '10.0.0.9');
    expect(locked.ok).toBe(false);
    expect(locked.status).toBe(429);
    expect(locked.retryAfterSec).toBeGreaterThan(0);

    // Từ IP khác vẫn bị khóa theo username key!
    const lockedByUser = store.login({ username: 'GunnerPro1', password: 'SecretPass123' }, '10.0.0.88');
    expect(lockedByUser.status).toBe(429);

    // Token giả mạo chữ ký bị từ chối
    expect(store.verifySessionToken(`${reg.sessionToken}tampered`)).toBeNull();
    expect(store.verifySessionToken(reg.sessionToken!)).not.toBeNull();

    // Thu hồi token khi Logout -> hết hiệu lực ngay lập tức
    store.revokeToken(reg.sessionToken!);
    expect(store.verifySessionToken(reg.sessionToken!)).toBeNull();

    // Giới hạn tối đa 3 tài khoản mới / IP / giờ (mặc định)
    const regIpLimit = new AuthStore({ storagePath: null, requireCaptcha: false });
    expect(regIpLimit.register({ username: 'AccOne1', password: 'StrongPass11' }, '10.9.9.1').ok).toBe(true);
    expect(regIpLimit.register({ username: 'AccTwo2', password: 'StrongPass22' }, '10.9.9.1').ok).toBe(true);
    expect(regIpLimit.register({ username: 'AccThree3', password: 'StrongPass33' }, '10.9.9.1').ok).toBe(true);
    const fourth = regIpLimit.register({ username: 'AccFour4', password: 'StrongPass44' }, '10.9.9.1');
    expect(fourth.ok).toBe(false);
    expect(fourth.status).toBe(429);
  });

  it('Google OAuth tạo tài khoản Lv.1 an toàn, chặn email chưa xác minh, chống CSRF state & đăng nhập lại đúng tài khoản', () => {
    const store = new AuthStore({ storagePath: null });

    // Email chưa xác minh bị từ chối (403)
    const unverified = store.loginOrRegisterWithGoogle({
      sub: 'google-sub-001',
      email: 'fake@example.com',
      email_verified: false,
      name: 'Fake User'
    });
    expect(unverified.ok).toBe(false);
    expect(unverified.status).toBe(403);

    // Lần đầu đăng ký bằng Google -> tạo tài khoản mới Lv.1, 5000 Vàng, giữ đúng phe & vũ khí chọn
    const first = store.loginOrRegisterWithGoogle(
      {
        sub: 'google-sub-999',
        email: 'Gunner.Google@gmail.com',
        email_verified: true,
        name: '<b>Gà Google</b>'
      },
      { preferredTeam: 2, starterWeaponId: 'thunder' },
      '10.1.2.3'
    );
    expect(first.ok).toBe(true);
    expect(first.isNew).toBe(true);
    expect(first.user?.level).toBe(1);
    expect(first.user?.gold).toBe(5000);
    expect(first.user?.preferredTeam).toBe(2);
    expect(first.user?.authProvider).toBe('google');
    expect(first.user?.displayName).not.toContain('<');

    // Lần sau đăng nhập cùng Google sub -> vào đúng tài khoản cũ (isNew = false)
    const second = store.loginOrRegisterWithGoogle(
      {
        sub: 'google-sub-999',
        email: 'Gunner.Google@gmail.com',
        email_verified: true,
        name: 'Gà Google'
      },
      { preferredTeam: 2 },
      '10.1.2.99'
    );
    expect(second.ok).toBe(true);
    expect(second.isNew).toBe(false);
    expect(second.user?.accountId).toBe(first.user?.accountId);

    // PKCE & State bind cookie CSRF protection
    const tx = store.createGoogleOAuthTransaction({ preferredTeam: 2, starterWeaponId: 'boomerang' });
    expect(store.consumeGoogleOAuthTransaction(tx.state, 'wrong_cookie')).toBeNull();
    const consumed = store.consumeGoogleOAuthTransaction(tx.state, tx.bindSecret);
    expect(consumed?.preferredTeam).toBe(2);
    // Dùng lại state lần 2 bị chặn
    expect(store.consumeGoogleOAuthTransaction(tx.state, tx.bindSecret)).toBeNull();
  });

  it('1 tài khoản chỉ giữ 1 phiên đăng nhập duy nhất: máy mới login sẽ vô hiệu hóa token và wsTicket của máy cũ', () => {
    const store = new AuthStore({ storagePath: null, requireCaptcha: false });
    const reg = store.register({ username: 'SingleSession1', password: 'StrongPass123' }, '10.0.0.1');
    expect(reg.ok).toBe(true);

    const tokenMachineA = reg.sessionToken!;
    const ticketMachineA = store.issueWsTicket(reg.user!.accountId)!;
    expect(store.verifySessionToken(tokenMachineA)).not.toBeNull();

    // Máy B đăng nhập cùng tài khoản
    const loginB = store.login({ username: 'SingleSession1', password: 'StrongPass123' }, '10.0.0.2');
    expect(loginB.ok).toBe(true);
    const tokenMachineB = loginB.sessionToken!;
    expect(tokenMachineB).not.toBe(tokenMachineA);

    // Token & wsTicket của máy A bị vô hiệu hóa ngay lập tức
    expect(store.verifySessionToken(tokenMachineA)).toBeNull();
    expect(store.verifySessionTokenDetailed(tokenMachineA).reason).toBe('session_replaced');
    expect(store.redeemWsTicket(ticketMachineA)).toBeNull();

    // Token máy B vẫn hợp lệ
    expect(store.verifySessionToken(tokenMachineB)).not.toBeNull();
  });
});
