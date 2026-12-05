import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { CircuitPattern, FocusStatusBar } from '../../components/Brand';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errMsg } from '../../api';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { TextField } from '../../components/Form';
import { Icon } from '../../components/Icon';
import { Screen } from '../../components/Screen';
import { useOverlay } from '../../components/Overlay';
import type { ScreenProps } from '../../navigation/types';
import { colors, gradients, GRADIENT_PROPS, radius } from '../../theme';

export default function LoginScreen({ navigation }: ScreenProps<'Login'>) {
  const { login } = useAuth(); //lấy hàm login từ AuthContext
  const ui = useOverlay(); //lấy hộp thoại dùng chung (chuẩn bị sẵn ở App.tsx)
  const insets = useSafeAreaInsets(); //lấy chiều cao phần trên cùng của điện thoại (giờ, pin, tai thỏ) để khối xanh không bị che
  const [email, setEmail] = useState(''); //biến email khi user gõ
  const [password, setPassword] = useState(''); //biến password khi user gõ
  const [busy, setBusy] = useState(false); //biến bật/tắt vòng quay ở nút
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({}); //biến chứa lỗi của ô email, ô mật khẩu

  const submit = async () => { //hàm submit: chạy khi bấm nút "Đăng nhập" hoặc ấn Enter ở ô mật khẩu
    const e: typeof errors = {}; //tạo túi lỗi rỗng
    if (!email.trim()) e.email = 'Nhập email (hoặc số điện thoại)'; //ô email để trống thì báo lỗi
    if (!password) e.password = 'Nhập mật khẩu'; //ô mật khẩu để trống thì báo lỗi
    setErrors(e); //hiện lỗi đỏ ra màn hình (nếu có) (chỉ hiện lỗi đỏ sau khi bấm nút Đăng nhập hoặc gõ xong mật khẩu rồi ấn Enter)
    if (Object.keys(e).length) return; //email hoặc password có lỗi thì dừng, không gửi
    setBusy(true); //bật vòng quay ở nút
    try {
      await login(email, password); //gửi email + mật khẩu lên máy chủ (qua AuthContext) và chờ. Đúng thì AuthContext cất token, RootNavigator tự mở Trang chủ (thợ chưa gửi hồ sơ thì mở Hoàn thiện hồ sơ)
    } catch (err) {
      void ui.alert('Không đăng nhập được', errMsg(err), 'danger'); //sai email/mật khẩu thì hiện hộp đỏ kèm lý do
    } finally {
      setBusy(false); //dù đúng hay sai, cuối cùng tắt vòng quay
    }
  };

  return (
    <Screen bg={colors.white} noTopInset>
      <FocusStatusBar style="light" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        {/* khối màu xanh trên cùng: logo, chữ "Thợ Nhanh" */}
        <LinearGradient colors={gradients.primary} {...GRADIENT_PROPS} style={[styles.hero, { paddingTop: insets.top + 36 }]}>
          <CircuitPattern />
          <View style={styles.logo}>
            <Icon name="lightning-bolt" size={38} color={colors.navy} />
          </View>
          <Text style={styles.brand}>Thợ Nhanh</Text>
          <Text style={styles.brandSub}>Đối tác thợ điện</Text>
        </LinearGradient>

        <View style={styles.form}>
          <Text style={styles.title}>Đăng nhập</Text>
          {/* ô Email */}
          <TextField
            label="Email"
            icon="email-outline"
            placeholder="ten@email.com"
            value={email} //hiển thị cái đang lưu trong biến email ra ô
            onChangeText={setEmail} //user gõ chữ gì thì cất vào biến email
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            error={errors.email} //chữ đỏ dưới ô Email khi có lỗi
            returnKeyType="next"
          />
          {/* ô Mật khẩu */}
          <TextField
            label="Mật khẩu"
            icon="lock-outline"
            placeholder="Ít nhất 8 ký tự"
            value={password} //hiển thị cái đang lưu trong biến password ra ô
            onChangeText={setPassword} //user gõ chữ gì thì cất vào biến password
            secure
            autoComplete="password"
            error={errors.password} //nếu trong biến errors có câu lỗi mật khẩu thì hiển thị câu đó thành chữ đỏ dưới ô Mật khẩu. Không có lỗi thì không hiện gì
            onSubmitEditing={submit} //gõ xong mật khẩu, ấn Enter thì chạy hàm submit luôn
            returnKeyType="go"
          />
          {/* bấm "Quên mật khẩu?" thì sang màn Quên mật khẩu (mở màn ForgotPassword đã được quy định trong RootNavigator.tsx), mang theo email đã gõ */}
          <Pressable onPress={() => navigation.navigate('ForgotPassword', { email })} style={{ alignSelf: 'flex-end' }} hitSlop={8}>
            <Text style={styles.link}>Quên mật khẩu?</Text>
          </Pressable>
          {/* bấm nút "Đăng nhập" thì chạy submit, đang gửi thì nút quay */}
          <Button title="Đăng nhập" onPress={submit} loading={busy} size="lg" />

          <View style={styles.footer}>
            <Text style={styles.footerText}>Chưa có tài khoản đối tác?</Text>
            {/* bấm "Đăng ký làm thợ" thì sang màn Đăng ký (màn Register quy định trong RootNavigator.tsx) */}
            <Pressable onPress={() => navigation.navigate('Register')} hitSlop={8}>
              <Text style={styles.link}>Đăng ký làm thợ</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

//phần trình bày (màu, cỡ chữ, khoảng cách)
const styles = StyleSheet.create({
  hero: { paddingHorizontal: 24, paddingBottom: 44, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  logo: { width: 72, height: 72, borderRadius: 24, backgroundColor: colors.volt, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  brand: { color: colors.white, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  brandSub: { color: colors.volt, fontSize: 15, fontWeight: '700', marginTop: 2 },
  form: { padding: 24, gap: 14, marginTop: -16, backgroundColor: colors.white, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 2 },
  link: { color: colors.navy, fontWeight: '700', fontSize: 14, textDecorationLine: 'underline' },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 6 },
  footerText: { color: colors.muted, fontSize: 14 },
});
