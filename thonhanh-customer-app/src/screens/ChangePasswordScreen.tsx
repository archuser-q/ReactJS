import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { DetailHeader, Screen } from '../components/Screen';
import { GradientButton } from '../components/GradientButton';
import { AuthError, AuthField } from '../components/auth/AuthField';
import { PasswordRules } from '../components/auth/PasswordRules';
import { api, errMsg } from '../api';
import { useNav } from '../navigation/NavigationContext';
import { colors } from '../theme';
import { PASSWORD_HINT, passwordError } from '../utils/password';

/** Đổi mật khẩu */
export default function ChangePasswordScreen() {
  const { goBack } = useNav();
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!oldPw) return setError('Vui lòng nhập mật khẩu hiện tại');
    const pwErr = passwordError(newPw, 'Mật khẩu mới');
    if (pwErr) return setError(pwErr);
    if (newPw !== confirm) return setError('Mật khẩu nhập lại không khớp');
    setLoading(true);
    try {
      const res = await api.changePassword(oldPw, newPw);
      Alert.alert('Thành công', res.message, [{ text: 'OK', onPress: goBack }]);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen bg={colors.pageBg}>
      <DetailHeader title="Đổi mật khẩu" />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <AuthField label="Mật khẩu hiện tại" icon="lock-outline" secure value={oldPw} onChangeText={setOldPw} />
          <AuthField label="Mật khẩu mới" icon="lock-reset" placeholder={PASSWORD_HINT} secure value={newPw} onChangeText={setNewPw} />
          <PasswordRules value={newPw} />
          <AuthField label="Nhập lại mật khẩu mới" icon="lock-check-outline" secure value={confirm} onChangeText={setConfirm} onSubmitEditing={submit} />
        </View>
        <AuthError text={error} />
        <GradientButton title="Lưu mật khẩu" onPress={submit} loading={loading} style={{ marginTop: 20 }} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingVertical: 16 },
  card: { gap: 12, backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.gray100 },
});
