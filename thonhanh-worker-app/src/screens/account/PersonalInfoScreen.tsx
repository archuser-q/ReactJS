/*
TÓM TẮT FILE PersonalInfoScreen.tsx (màn Thông tin cá nhân, Bước 1 của Hoàn thiện hồ sơ; cũng mở được từ màn Tài khoản):
- Dữ liệu: hỏi máy chủ hồ sơ thợ để điền sẵn các ô.
- Thợ sửa ảnh đại diện, họ tên, SĐT (bắt buộc), số năm kinh nghiệm, giới thiệu bản thân.
- Bấm "Lưu thông tin" -> hàm save kiểm tra họ tên + SĐT -> gửi lên máy chủ -> quay về màn trước (Bước 1 hiện ✓).
*/
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { useQueryClient } from '@tanstack/react-query';
import { api, errMsg, qk } from '../../api';
import { useAuth, useWorkerMe } from '../../auth/AuthContext';
import { Avatar } from '../../components/Bits';
import { Button } from '../../components/Button';
import { TextField } from '../../components/Form';
import { Icon } from '../../components/Icon';
import { useOverlay } from '../../components/Overlay';
import { useUploadImages } from '../../components/Photos';
import { Header, Screen } from '../../components/Screen';
import { StateView } from '../../components/StateView';
import type { ScreenProps } from '../../navigation/types';
import { colors, radius } from '../../theme';

const MAX_YEARS = 50; //số năm kinh nghiệm tối đa được chọn
//đổi số năm thành chữ để hiện: 0 -> "Dưới 1 năm", 3 -> "3 năm". Dùng ở: dòng chữ giữa 2 nút - và + (bên dưới)
const yearsText = (y: number) => (y === 0 ? 'Dưới 1 năm' : `${y} năm`);

export default function PersonalInfoScreen({ navigation }: ScreenProps<'PersonalInfo'>) {
  // ===== DỮ LIỆU: lấy từ đâu =====
  const me = useWorkerMe(); //hỏi máy chủ hồ sơ thợ (hàm useWorkerMe trong AuthContext.tsx) để điền sẵn các ô bằng thông tin hiện có
  const { setUser } = useAuth(); //hàm cập nhật thông tin thợ trong AuthContext (dùng sau khi lưu, để tên/ảnh mới hiện khắp app)
  const qc = useQueryClient();
  const ui = useOverlay();
  const upload = useUploadImages(); //công cụ chọn ảnh + tải ảnh lên máy chủ (components/Photos.tsx). Dùng ở: hàm changeAvatar
  //form = những gì đang có trong các ô nhập (họ tên, SĐT, giới thiệu, số năm kinh nghiệm, ảnh đại diện). Gõ vào ô nào thì form đổi theo
  const [form, setForm] = useState({ full_name: '', phone: '', bio: '', experience_years: 0, avatar_url: null as string | null });
  const [busy, setBusy] = useState(false); //đang lưu hay không (để nút Lưu hiện vòng quay)
  //err = chữ đỏ báo lỗi dưới ô Họ tên / ô Số điện thoại (do hàm save đặt vào)
  const [err, setErr] = useState<{ full_name?: string; phone?: string }>({});

  //có hồ sơ từ máy chủ thì điền sẵn những dữ liệu (nếu có) vào ô nhập liệu để user đỡ phải gõ lại vào các ô (chạy khi dữ liệu về)
  useEffect(() => {
    if (!me.data) return;
    setForm({
      full_name: me.data.user.full_name,
      phone: me.data.user.phone ?? '',
      bio: me.data.profile.bio ?? '',
      experience_years: me.data.profile.experience_years,
      avatar_url: me.data.user.avatar_url,
    });
  }, [me.data]);

  if (!me.data) { //chưa có dữ liệu (đang tải, hoặc lỗi mạng) thì chỉ hiện tiêu đề + vòng quay / thông báo lỗi
    return (
      <Screen>
        <Header title="Thông tin cá nhân" />
        <StateView loading={me.isLoading} error={me.error ? errMsg(me.error) : null} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }

  // Chỉ bật nút Lưu khi thực sự có thay đổi
  //dirty = có ô nào khác với thông tin đang lưu trên máy chủ không. Dùng ở: nút Lưu (chưa đổi gì thì nút mờ, ghi "Chưa có thay đổi")
  //Hiểu đơn giản: dirty quyết định nút dưới cùng sáng hay mờ (Chưa sửa ô nào: nút mờ, ghi "Chưa có thay đổi"; Sửa bất kỳ ô nào: nút sáng, ghi "Lưu thông tin")
  const dirty =
    form.full_name !== me.data.user.full_name ||
    form.phone !== (me.data.user.phone ?? '') ||
    form.bio !== (me.data.profile.bio ?? '') ||
    form.experience_years !== me.data.profile.experience_years ||
    form.avatar_url !== me.data.user.avatar_url;

  // ===== HÀM changeAvatar: chạy khi bấm vào ảnh đại diện (tròn, trên cùng) =====
  const changeAvatar = async () => {
    const [url] = await upload.run({ title: 'Ảnh đại diện' }); //hỏi "Chụp ảnh mới" hay "Chọn từ thư viện", rồi tải ảnh lên máy chủ; url = địa chỉ ảnh vừa tải
    if (url) setForm((f) => ({ ...f, avatar_url: url })); //đưa ảnh mới vào form (chưa lưu hồ sơ, phải bấm nút Lưu)
  };

  // ===== HÀM save: chạy khi bấm nút "Lưu thông tin" (dưới cùng) =====
  const save = async () => {
    // GIAI ĐOẠN 1: kiểm tra 2 ô bắt buộc (là ô họ tên và ô sđt)
    const e: typeof err = {};
    if (form.full_name.trim().length < 2) e.full_name = 'Nhập họ tên đầy đủ'; //họ tên dưới 2 ký tự -> lỗi
    const phone = form.phone.replace(/\s|\./g, ''); //bỏ dấu cách, dấu chấm trong SĐT (VD "0912 345 678" -> "0912345678")
    if (!/^0\d{9}$/.test(phone)) e.phone = 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0'; //SĐT phải đúng 10 số, bắt đầu bằng 0
    setErr(e); //hiện chữ đỏ dưới ô bị sai
    if (Object.keys(e).length) return; //có lỗi thì dừng, cho sửa
    // GIAI ĐOẠN 2: gửi lên máy chủ
    setBusy(true); //bật vòng quay trên nút
    try {
      const res = await api.updateProfile({ //gọi hàm updateProfile trong api/index.ts để lưu thông tin lên máy chủ; res = hồ sơ mới máy chủ trả về
        full_name: form.full_name.trim(),
        phone,
        bio: form.bio.trim() || null,
        experience_years: form.experience_years,
        avatar_url: form.avatar_url,
      });
      qc.setQueryData(qk.me, res); //app dùng ngay hồ sơ mới (giống ở màn Hoàn thiện hồ sơ)
      setUser(res.user); //cập nhật tên/ảnh mới cho cả app (VD "Xin chào, <tên>")
      ui.toast('Đã lưu thông tin'); //thông báo nhỏ, tự biến mất
      navigation.goBack(); //quay về màn trước (Hoàn thiện hồ sơ hoặc Tài khoản) -> ở Hoàn thiện hồ sơ, Bước 1 hiện ✓
    } catch (ex) {
      void ui.alert('Chưa lưu được', errMsg(ex), 'danger'); //máy chủ từ chối (VD SĐT đã có người dùng) -> hộp đỏ ghi lý do
    } finally {
      setBusy(false); //dù thành công hay lỗi, cuối cùng tắt vòng quay
    }
  };

  return (
    <Screen bg={colors.white}>
      {/* [Nút + Chữ] thanh tiêu đề trên cùng: nút ← (quay lại) + chữ "Thông tin cá nhân" */}
      <Header title="Thông tin cá nhân" />
      {/* phần thân, cuộn được */}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        {/* [Nút + Hình] ảnh đại diện tròn ở giữa, có biểu tượng máy ảnh nhỏ: bấm thì chạy hàm changeAvatar */}
        <Pressable onPress={changeAvatar} style={styles.avatarBox}>
          <Avatar name={form.full_name} uri={form.avatar_url} size={84} />
          <View style={styles.camera}>
            <Icon name={upload.uploading ? 'progress-upload' : 'camera'} size={16} color="#fff" />
          </View>
        </Pressable>
        {/* [Ô nhập] "Họ và tên (như trên CCCD)": gõ vào thì form.full_name đổi theo; sai thì chữ đỏ hiện dưới ô */}
        <TextField label="Họ và tên (như trên CCCD)" icon="account-outline" value={form.full_name} onChangeText={(t) => setForm((f) => ({ ...f, full_name: t }))} error={err.full_name} />
        {/* [Ô nhập] "Số điện thoại liên hệ *" (bắt buộc): bàn phím số; sai thì chữ đỏ hiện dưới ô */}
        <TextField
          label="Số điện thoại liên hệ *"
          icon="phone-outline"
          value={form.phone}
          onChangeText={(t) => setForm((f) => ({ ...f, phone: t }))}
          keyboardType="phone-pad"
          placeholder="09xxxxxxxx"
          error={err.phone}
        />
        {/* [Ô nhập, bị khoá] "Email đăng nhập": chỉ để xem, không sửa được (editable={false}) */}
        <TextField label="Email đăng nhập" icon="email-outline" value={me.data.user.email ?? ''} editable={false} />
        {/* [Khung] "Số năm kinh nghiệm làm thợ điện": nút - (bớt 1 năm), chữ ở giữa (VD "3 năm"), nút + (thêm 1 năm) */}
        {/* Thợ tự khai, chỉ để khách và admin tham khảo; ghép đơn dùng số đơn đã làm trên hệ thống */}
        <View>
          <Text style={styles.label}>Số năm kinh nghiệm làm thợ điện</Text>
          <View style={styles.expRow}>
            {/* [Nút] - : bớt 1 năm (không xuống dưới 0) */}
            <Pressable
              onPress={() => setForm((f) => ({ ...f, experience_years: Math.max(0, f.experience_years - 1) }))}
              style={styles.stepBtn}
              hitSlop={6}
              accessibilityLabel="Bớt 1 năm"
            >
              <Icon name="minus" size={22} color={form.experience_years > 0 ? colors.primary : colors.faint} />
            </Pressable>
            {/* [Chữ] số năm ở giữa, VD "Dưới 1 năm", "3 năm" */}
            <Text style={styles.expValue}>{yearsText(form.experience_years)}</Text>
            {/* [Nút] + : thêm 1 năm (tối đa 50) */}
            <Pressable
              onPress={() => setForm((f) => ({ ...f, experience_years: Math.min(MAX_YEARS, f.experience_years + 1) }))}
              style={styles.stepBtn}
              hitSlop={6}
              accessibilityLabel="Thêm 1 năm"
            >
              <Icon name="plus" size={22} color={form.experience_years < MAX_YEARS ? colors.primary : colors.faint} />
            </Pressable>
          </View>
        </View>
        {/* [Ô nhập] "Giới thiệu bản thân" (không bắt buộc): ô nhiều dòng, tối đa 1000 ký tự */}
        <TextField
          label="Giới thiệu bản thân"
          icon="text-account"
          value={form.bio}
          onChangeText={(t) => setForm((f) => ({ ...f, bio: t }))}
          multiline
          maxLength={1000}
          placeholder="VD: Chuyên sửa chập điện, thay aptomat, lắp đèn"
        />
        {/* [Nút] "Lưu thông tin" (dưới cùng): bấm thì chạy hàm save; chưa đổi gì thì nút mờ, ghi "Chưa có thay đổi" */}
        <Button title={dirty ? 'Lưu thông tin' : 'Chưa có thay đổi'} onPress={save} loading={busy} disabled={!dirty} size="lg" />
      </ScrollView>
    </Screen>
  );
}

// ===== KIỂU DÁNG (màu, cỡ chữ, khoảng cách) =====
const styles = StyleSheet.create({
  body: { padding: 20, gap: 16, paddingBottom: 40 },
  avatarBox: { alignItems: 'center', gap: 8 },
  camera: { position: 'absolute', top: 58, left: '55%', width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  label: { fontSize: 13, fontWeight: '700', color: colors.body, marginBottom: 8 },
  expRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primaryLight,
    borderRadius: radius.lg,
    padding: 6,
  },
  stepBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  expValue: { fontSize: 18, fontWeight: '800', color: colors.primary },
});
