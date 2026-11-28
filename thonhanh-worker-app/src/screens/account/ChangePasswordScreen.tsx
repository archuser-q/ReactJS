/** Đổi mật khẩu: cần mật khẩu hiện tại; mật khẩu mới theo cùng quy tắc với backend (utils/password.ts).  [B] */
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { api, errMsg } from '../../api';
import { Button } from '../../components/Button';
import { TextField } from '../../components/Form';
import { useOverlay } from '../../components/Overlay';
import { PasswordRules } from '../../components/PasswordRules';
import { Header, Screen } from '../../components/Screen';
import type { ScreenProps } from '../../navigation/types';
import { passwordProblem } from '../../utils/password';

export default function ChangePasswordScreen({ navigation }: ScreenProps<'ChangePassword'>) {
  const ui = useOverlay();
  const [oldPw, setOld] = useState('');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!oldPw) return void ui.alert('Thiếu mật khẩu hiện tại', 'Nhập mật khẩu bạn đang dùng để đăng nhập.', 'warning');
    const pwErr = passwordProblem(pw);
    if (pwErr) return void ui.alert('Mật khẩu mới chưa đạt', pwErr, 'warning');
    if (pw !== confirm) return void ui.alert('Không khớp', 'Mật khẩu nhập lại không khớp.', 'warning');
    setBusy(true);
    try {
      await api.changePassword(oldPw, pw);
      ui.toast('Đã đổi mật khẩu');
      navigation.goBack();
    } catch (e) {
      void ui.alert('Chưa đổi được', errMsg(e), 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header title="Đổi mật khẩu" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <TextField label="Mật khẩu hiện tại" icon="lock-outline" value={oldPw} onChangeText={setOld} secure autoComplete="current-password" />
        <TextField label="Mật khẩu mới" icon="lock-plus-outline" value={pw} onChangeText={setPw} secure autoComplete="new-password" />
        <PasswordRules value={pw} />
        <TextField label="Nhập lại mật khẩu mới" icon="lock-check-outline" value={confirm} onChangeText={setConfirm} secure />
        <Button title="Lưu mật khẩu" onPress={save} loading={busy} size="lg" />
      </ScrollView>
    </Screen>
  );
}
