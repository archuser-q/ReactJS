import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { errMsg } from '../../api';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { TextField } from '../../components/Form';
import { Icon } from '../../components/Icon';
import { useOverlay } from '../../components/Overlay';
import { Header, Screen } from '../../components/Screen';
import type { ScreenProps } from '../../navigation/types';
import { colors, radius } from '../../theme';
import { PasswordRules } from '../../components/PasswordRules';
import { passwordProblem } from '../../utils/password';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; //Mẫu để kiểm tra email có đúng dạng ten@abc.xyz không.

export default function RegisterScreen({ navigation }: ScreenProps<'Register'>) {
  const { register } = useAuth(); //lấy hàm register từ AuthContext
  const ui = useOverlay(); //lấy hộp thoại dùng chung (chuẩn bị sẵn ở App.tsx)

  // Là chỗ màn hình ghi nhớ những gì đang có: 4 ô user đang gõ (form), đã tick điều khoản chưa (agree), đang gửi hay không (busy), các lỗi đỏ (errors)
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm: '' });
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v })); //hàm dùng chung cho 4 ô: user gõ ở ô nào thì cất chữ vào đúng phần đó trong form

  const submit = async () => { //Hàm submit này chạy khi bấm "Tạo tài khoản"
    // ===== GIAI ĐOẠN 1: KIỂM TRA 4 Ô NHẬP =====
    const e: typeof errors = {}; // Tạo một "túi" rỗng tên e để gom các lỗi tìm thấy
    if (form.full_name.trim().length < 2) e.full_name = 'Nhập họ tên đầy đủ (như trên CCCD)'; // Nếu họ tên (đã bỏ dấu cách thừa ở 2 đầu) ít hơn 2 ký tự thì bỏ lỗi này vào túi, gắn với ô họ tên
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Email không hợp lệ'; //Nếu email KHÔNG đúng mẫu ten@abc.xyz
    const pwErr = passwordProblem(form.password); // Dòng này và dòng dưới gọi hàm passwordProblem ở src/utils/password.ts để kiểm tra mật khẩu. Mật khẩu không đủ mạnh thì báo lỗi dưới ô, đủ mạnh thì đi tiếp.
    if (pwErr) e.password = pwErr;
    if (form.confirm !== form.password) e.confirm = 'Mật khẩu nhập lại không khớp'; //Nếu ô "nhập lại" khác ô mật khẩu
    setErrors(e); //Đưa các lỗi trong túi ra màn hình: hiện chữ đỏ dưới đúng ô bị sai
    if (Object.keys(e).length) return; //Túi có lỗi nào (1 lỗi trở lên) thì dừng hàm ngay, mấy dòng phía dưới như kiểm tra tick điều khoản hay gửi lên máy chủ đều không chạy.

    // ===== GIAI ĐOẠN 2: KIỂM TRA ĐÃ TICK ĐIỀU KHOẢN =====
    if (!agree) { // Nếu CHƯA tick "Tôi đồng ý điều khoản"
      void ui.alert('Chưa đồng ý điều khoản', 'Vui lòng đọc và đồng ý Điều khoản đối tác để tiếp tục.', 'warning'); // thì hiện hộp cảnh báo màu vàng
      return; // rồi DỪNG
    }

    // ===== GIAI ĐOẠN 3: GỬI LÊN MÁY CHỦ =====
    setBusy(true); //bật trạng thái "đang gửi", nút hiện vòng quay
    try {
      await register({ full_name: form.full_name.trim(), email: form.email.trim(), password: form.password }); //Gửi họ tên, email, mật khẩu lên máy chủ để đăng ký, và đứng chờ máy chủ trả lời (register là hàm của AuthContext)
      ui.toast('Đăng ký thành công'); //Chạy được tới dòng này tức là máy chủ báo đăng ký được, nên hiện thông báo "Đăng ký thành công". Sau đó AuthContext cất token, RootNavigator tự mở màn Hoàn thiện hồ sơ
    } catch (err) { //Nếu dòng register bị lỗi (máy chủ từ chối, mất mạng…) thì nhảy vào đây
      void ui.alert('Không đăng ký được', errMsg(err), 'danger'); //hiện hộp đỏ kèm lý do máy chủ gửi về, ví dụ "Email đã được đăng ký"
    } finally {
      setBusy(false); //dù thành công hay lỗi, cuối cùng tắt vòng quay
    }
  };

  return (
    <Screen bg={colors.white}>
      {/* tiêu đề trên cùng */}
      <Header title="Đăng ký làm đối tác" subtitle="Miễn phí, chỉ mất khoảng 5 phút" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        {/* thanh 4 bước: Tạo tài khoản → Gửi hồ sơ → Được duyệt → Nhận việc (bước 1 tô màu) */}
        <View style={styles.steps}>
          {['Tạo tài khoản', 'Gửi hồ sơ', 'Được duyệt', 'Nhận việc'].map((s, i) => (
            <View key={s} style={styles.step}>
              <View style={[styles.stepDot, i === 0 && { backgroundColor: colors.primary }]}>
                <Text style={[styles.stepNum, i === 0 && { color: colors.white }]}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{s}</Text>
            </View>
          ))}
        </View>
        {/* ô Họ và tên: hiển thị form.full_name, user gõ gì thì cất vào form.full_name, có lỗi thì chữ đỏ dưới ô */}
        <TextField label="Họ và tên" icon="account-outline" placeholder="Nguyễn Văn A" value={form.full_name} onChangeText={set('full_name')} error={errors.full_name} autoComplete="name" />
        {/* ô Email */}
        <TextField
          label="Email"
          icon="email-outline"
          placeholder="ten@email.com"
          value={form.email} //hiển thị cái đang lưu trong form.email ra ô
          onChangeText={set('email')} //user gõ chữ gì thì cất vào form.email
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          error={errors.email} //chữ đỏ dưới ô Email khi có lỗi
        />
        {/* ô Mật khẩu: tương tự, cất vào form.password, chữ bị che thành dấu chấm (secure) */}
        <TextField label="Mật khẩu" icon="lock-outline" placeholder="Ít nhất 8 ký tự, có chữ và số" value={form.password} onChangeText={set('password')} secure error={errors.password} autoComplete="new-password" />
        {/* các điều kiện mật khẩu (8 ký tự, có chữ và số...), đạt điều kiện nào thì tick xanh điều kiện đó */}
        <PasswordRules value={form.password} />
        {/* ô Nhập lại mật khẩu: cất vào form.confirm; gõ xong ấn Enter thì chạy hàm submit luôn */}
        <TextField label="Nhập lại mật khẩu" icon="lock-check-outline" placeholder="Nhập lại mật khẩu" value={form.confirm} onChangeText={set('confirm')} secure error={errors.confirm} onSubmitEditing={submit} />

        {/* ô tick điều khoản: bấm vào thì đổi agree (chưa tick thành tick, tick thành bỏ tick) */}
        <Pressable onPress={() => setAgree((v) => !v)} style={styles.agree} hitSlop={6}>
          <Icon name={agree ? 'checkbox-marked' : 'checkbox-blank-outline'} size={22} color={agree ? colors.primary : colors.faint} />
          <Text style={styles.agreeText}>
            Tôi đồng ý với <Text style={{ color: colors.primary, fontWeight: '700' }}>Điều khoản đối tác</Text>: cung cấp thông tin trung thực,
            tuân thủ an toàn điện, chịu phí nền tảng 15% mỗi đơn.
          </Text>
        </Pressable>

        {/* bấm nút "Tạo tài khoản" thì chạy submit, đang gửi thì nút quay */}
        <Button title="Tạo tài khoản" onPress={submit} loading={busy} size="lg" />
        {/* bấm "Đã có tài khoản? Đăng nhập" thì quay lại màn Đăng nhập (goBack = quay về màn trước) */}
        <Pressable onPress={() => navigation.goBack()} style={{ alignSelf: 'center', marginTop: 6 }} hitSlop={8}>
          <Text style={styles.footer}>
            Đã có tài khoản? <Text style={{ color: colors.primary, fontWeight: '700' }}>Đăng nhập</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

//phần trình bày (màu, cỡ chữ, khoảng cách)
const styles = StyleSheet.create({
  body: { padding: 20, gap: 14, paddingBottom: 40 },
  steps: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.primaryLight, padding: 12, borderRadius: radius.lg },
  step: { alignItems: 'center', gap: 4, flex: 1 },
  stepDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  stepNum: { fontSize: 12, fontWeight: '800', color: colors.primary },
  stepText: { fontSize: 11, color: colors.primary, fontWeight: '600', textAlign: 'center' },
  agree: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  agreeText: { flex: 1, fontSize: 13, color: colors.muted, lineHeight: 19 },
  footer: { fontSize: 14, color: colors.muted },
});
