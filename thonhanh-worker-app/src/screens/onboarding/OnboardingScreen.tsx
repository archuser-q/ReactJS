/*
TÓM TẮT FILE OnboardingScreen.tsx (màn Hoàn thiện hồ sơ):
- Dữ liệu: hỏi máy chủ hồ sơ thợ (còn thiếu gì, đã gửi chưa, đã duyệt chưa), 15 giây kiểm tra lại 1 lần.
- 3 thẻ bước: bấm thì sang màn Thông tin cá nhân / Nhóm dịch vụ / Giấy tờ xác minh. Làm xong thì thẻ có dấu ✓.
- Đủ 3 bước thì nút "Gửi hồ sơ xét duyệt" bấm được -> hàm submit gửi lên máy chủ -> màn đổi sang "đang xét duyệt".
- Nút X / "Để sau": bỏ qua, vào Trang chủ (chưa được duyệt thì chưa bật nhận đơn được).
*/
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { CircuitPattern, FocusStatusBar } from '../../components/Brand';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, errMsg, qk } from '../../api';
import { useAuth, useWorkerMe } from '../../auth/AuthContext';
import { useRefetchOnFocus } from '../../hooks/useRefetchOnFocus';
import { markOnboardingSkipped } from '../../utils/onboarding';
import { Banner, PulseDot } from '../../components/Bits';
import { Button } from '../../components/Button';
import { Icon, type IconName } from '../../components/Icon';
import { useOverlay } from '../../components/Overlay';
import { StateView } from '../../components/StateView';
import type { ScreenProps } from '../../navigation/types';
import { colors, gradients, GRADIENT_PROPS, op, radius } from '../../theme';
import { fmtAt } from '../../utils/format';

const REQUIRED = ['id_card_front', 'id_card_back', 'portrait'] as const; //3 ảnh bắt buộc: CCCD mặt trước, CCCD mặt sau, ảnh chân dung (chứng chỉ không bắt buộc)

/**
 * Hoàn thiện hồ sơ để được duyệt. Tự mở sau khi đăng ký (thợ chưa gửi hồ sơ); có nút X để bỏ qua,
 * vào app dùng bình thường và nộp sau (thẻ ở Trang chủ, Hồ sơ → Giấy tờ xác minh). Chưa được duyệt thì
 * chưa bật nhận đơn được. Thông báo kết quả duyệt do RootNavigator lo (dùng chung cho mọi màn).
 */
export default function OnboardingScreen({ navigation }: ScreenProps<'Onboarding'>) {
  const { user } = useAuth(); //thông tin thợ đang đăng nhập (để hiện "Xin chào, <tên>")
  const ui = useOverlay();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  // ===== DỮ LIỆU: lấy từ đâu =====
  const me = useWorkerMe({ poll: 15000 }); //hỏi máy chủ hồ sơ thợ (GET /api/worker/me); cứ 15 giây tự kiểm tra lại xem admin đã duyệt chưa
  const [submitting, setSubmitting] = useState(false); //đang gửi hồ sơ hay không (để nút Gửi hiện vòng quay)
  useRefetchOnFocus(me.refetch); //quay lại màn này (VD vừa làm xong 1 bước) thì hỏi lại ngay -> dấu ✓ hiện liền

  const ob = me.data?.onboarding; //phần "hồ sơ đủ hay thiếu" máy chủ trả về: bước nào xong, còn thiếu gì, gửi được chưa. Cả màn dựa vào ob để vẽ

  // Màn này mở trên Trang chủ (goBack) hoặc là màn đầu tiên sau đăng ký (thay bằng Trang chủ)
  //NÚT X / "Để sau, vào app trước" / "Vào trang chủ" đều gọi hàm này: ghi nhớ đã bỏ qua (lần sau mở app không tự mở màn này nữa) rồi về Trang chủ
  const close = () => {  // Hàm close này để xử lý khi người dùng ấn vào nút X ở màn "Hoàn thiện hồ sơ"
    if (user) void markOnboardingSkipped(user.id);  //ghi nhớ là thợ vừa bấm bỏ qua, để lần sau mở lại app không tự hiện lại màn Hoàn thiện hồ sơ nữa
    if (navigation.canGoBack()) navigation.goBack(); //Hiểu đơn giản dòng này và dòng dưới là: cả 2 trường hợp này đều đảm bảo khi người dùng ấn X ở màn "Hoàn thiện hồ sơ" thì đều sẽ được điểu hướng về màn "Trang chủ"
    else navigation.replace('Main');
  };

  if (!me.data || !ob) { //chưa có dữ liệu (đang tải, hoặc lỗi mạng) thì chỉ hiện vòng quay / thông báo lỗi + nút thử lại
    return (
      <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.bg }}>
        <StateView loading={me.isLoading} error={me.error ? errMsg(me.error) : null} onRetry={() => void me.refetch()} />
      </View>
    );
  }

  //đủ 3 ảnh bắt buộc chưa (ảnh đang chờ duyệt hoặc đã duyệt đều tính là đã có)
  const docsOk = REQUIRED.every((t) => ob.documents[t] === 'pending' || ob.documents[t] === 'approved');
  const state = me.data.profile.review_state; //trạng thái hồ sơ máy chủ báo: pending = đã gửi, đang chờ duyệt; rejected = bị từ chối; approved = đã duyệt
  const submitted = state === 'pending';
  const rejected = state === 'rejected';
  const approved = state === 'approved';
  const years = me.data.profile.experience_years;

  // ===== 3 BƯỚC: mỗi bước có tiêu đề, dòng mô tả, đã xong chưa (done), và go = bấm vào thì sang màn nào =====
  const steps: { title: string; sub: string; done: boolean; icon: IconName; go: () => void }[] = [
    {
      title: 'Thông tin cá nhân',
      sub: ob.has_phone
        ? `SĐT ${me.data.user.phone} · ${years ? `${years} năm kinh nghiệm` : 'kinh nghiệm dưới 1 năm'}`
        : 'Thêm số điện thoại và số năm kinh nghiệm',
      done: ob.has_phone, //xong khi đã có số điện thoại
      icon: 'account-outline',
      go: () => navigation.navigate('PersonalInfo'), //sang màn Thông tin cá nhân (PersonalInfoScreen.tsx)
    },
    {
      title: 'Nhóm dịch vụ nhận làm',
      sub: ob.has_skills
        ? me.data.skills.map((s) => s.category_name).join(', ')
        : 'Chọn nhóm việc bạn làm được',
      done: ob.has_skills, //xong khi đã chọn ít nhất 1 nhóm dịch vụ
      icon: 'lightning-bolt-outline',
      go: () => navigation.navigate('Skills'), //sang màn Nhóm dịch vụ (SkillsScreen.tsx)
    },
    {
      title: 'Giấy tờ xác minh',
      sub: docsOk ? 'Đã tải đủ CCCD 2 mặt và ảnh chân dung' : 'CCCD 2 mặt, ảnh chân dung, chứng chỉ (nếu có)',
      done: docsOk, //xong khi đủ 3 ảnh bắt buộc
      icon: 'card-account-details-outline',
      go: () => navigation.navigate('Documents'), //sang màn Giấy tờ xác minh (DocumentsScreen.tsx)
    },
  ];

  // ===== HÀM GỬI HỒ SƠ (nút "Gửi hồ sơ xét duyệt", chạy khi thợ bấm nút "Gửi hồ sơ xét duyệt") =====
  const submit = async () => {
    setSubmitting(true); //bật vòng quay trên nút
    try {
      const res = await api.submitVerification(); //gọi hàm submitVerification trong api/index.ts để gửi hồ sơ lên máy chủ; res = hồ sơ mới máy chủ trả về
      qc.setQueryData(qk.me, res); //cập nhật ngay hồ sơ mới -> màn "Hoàn thiện hồ sơ" đổi nội dung sang "Hồ sơ đang được xét duyệt"
      void qc.invalidateQueries({ queryKey: qk.home }); //Trang chủ cũng tải lại cho khớp, Trang chủ hiện đúng là "Hồ sơ đang được xét duyệt", không còn hiện nội dung cũ "Hoàn thiện hồ sơ"
      await ui.alert( //hiện hộp xanh báo gửi thành công
        'Đã gửi hồ sơ',
        'Có kết quả xét duyệt app sẽ báo cho bạn.',
        'success',
      );
    } catch (e) {
      void ui.alert('Chưa gửi được', errMsg(e), 'danger'); //máy chủ từ chối (VD còn thiếu ảnh) -> hộp đỏ ghi lý do
    } finally {
      setSubmitting(false); //dù thành công hay lỗi, cuối cùng tắt vòng quay
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FocusStatusBar style="light" />

      {/* ===== KHỐI 1: ĐẦU MÀN (phần nền màu chủ đạo ở trên cùng) ===== */}
      <LinearGradient colors={gradients.primary} {...GRADIENT_PROPS} style={[styles.head, { paddingTop: insets.top + 12 }]}>
        <CircuitPattern />
        <View style={styles.headRow}>
          <View style={{ flex: 1 }}>
            {/* [Chữ] "Xin chào," (chữ nhỏ, góc trên bên trái) */}
            <Text style={styles.hello}>Xin chào,</Text>
            {/* [Chữ] tên thợ, VD "Nguyễn Văn A" (chữ to, đậm, ngay dưới "Xin chào,") */}
            <Text style={styles.name}>{user?.full_name}</Text>
          </View>
          {/* [Nút] X (nút tròn, góc trên bên phải): bấm thì chạy hàm close (bỏ qua, vào Trang chủ) */}
          <Pressable onPress={close} style={styles.headBtn} hitSlop={8} accessibilityLabel="Bỏ qua, vào trang chủ">
            <Icon name="close" size={22} color="#fff" />
          </Pressable>
        </View>
        {/* [Chữ] tiêu đề lớn: "Hoàn thiện hồ sơ để bắt đầu nhận việc" (đã duyệt thì đổi thành "Hồ sơ đã được duyệt") */}
        <Text style={styles.headTitle}>{approved ? 'Hồ sơ đã được duyệt' : 'Hoàn thiện hồ sơ để bắt đầu nhận việc'}</Text>
        {/* [Khung] thanh tiến độ: 4 vạch ngang dưới tiêu đề (3 bước + đã gửi hồ sơ); vạch nào xong thì sáng trắng */}
        <View style={styles.progress}>
          {[...steps.map((s) => s.done), submitted || approved].map((d, i) => (
            <View key={i} style={[styles.progressSeg, d && { backgroundColor: '#fff' }]} />
          ))}
        </View>
      </LinearGradient>

      {/* ===== KHỐI 2: THÂN MÀN (phần nền xám bên dưới, kéo lên xuống được; kéo xuống ở đầu trang để tải lại) ===== */}
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: 40 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={me.isRefetching} onRefresh={() => void me.refetch()} tintColor={colors.primary} />}
      >
        {/* [Khung] dải xanh lá "Hồ sơ đã được duyệt. Bật nhận đơn..." + [Nút] "Vào trang chủ". Chỉ hiện khi đã được duyệt */}
        {approved ? (
          <>
            <Banner tone="success" text="Hồ sơ đã được duyệt. Bật nhận đơn ở Trang chủ để bắt đầu nhận việc." />
            <Button title="Vào trang chủ" icon="home-outline" size="lg" onPress={close} />
          </>
        ) : null}

        {/* [Khung] khung vàng có chấm nhấp nháy: "Hồ sơ đang được xét duyệt" + "Đã gửi lúc ...". Chỉ hiện khi đã gửi, đang chờ duyệt */}
        {submitted ? (
          <View style={styles.waiting}>
            <PulseDot color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={styles.waitTitle}>Hồ sơ đang được xét duyệt</Text>
              <Text style={styles.waitSub}>Đã gửi lúc {fmtAt(ob.submitted_at)}</Text>
            </View>
          </View>
        ) : null}

        {/* [Khung] dải đỏ ghi lý do admin từ chối. Chỉ hiện khi hồ sơ bị từ chối */}
        {rejected ? (
          <Banner tone="danger" text={ob.reject_reasons.join('\n') || 'Hồ sơ chưa được duyệt'} />
        ) : null}

        {/* ===== KHỐI 3: 3 THẺ BƯỚC ===== */}
        {/* [Nút] 3 thẻ trắng "Bước 1. Thông tin cá nhân", "Bước 2. Nhóm dịch vụ nhận làm", "Bước 3. Giấy tờ xác minh". Bấm thẻ thì sang màn của bước đó (s.go). Thông tin từng thẻ lấy từ biến steps ở trên */}
        {steps.map((s, i) => (
          <Pressable key={s.title} onPress={s.go} style={({ pressed }) => [styles.step, pressed && { opacity: 0.9 }]}>
            {/* [Hình] ô vuông icon bên trái thẻ: bước xong thì thành dấu ✓ xanh lá */}
            <View style={[styles.stepIcon, { backgroundColor: s.done ? colors.successBg : colors.primaryLight }]}>
              <Icon name={s.done ? 'check-bold' : s.icon} size={20} color={s.done ? colors.success : colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              {/* [Chữ] tên bước, VD "Bước 1. Thông tin cá nhân" (chữ đậm) */}
              <Text style={styles.stepTitle}>
                Bước {i + 1}. {s.title}
              </Text>
              {/* [Chữ] dòng mô tả nhỏ màu xám dưới tên bước, VD "Thêm số điện thoại và số năm kinh nghiệm" */}
              <Text style={styles.stepSub}>{s.sub}</Text>
            </View>
            {/* [Hình] mũi tên ">" bên phải thẻ */}
            <Icon name="chevron-right" size={22} color={colors.faint} />
          </Pressable>
        ))}

        {/* ===== KHỐI 4: KHUNG "CÒN THIẾU" ===== */}
        {/* [Khung] khung trắng tiêu đề "Còn thiếu" (chữ cam) + từng dòng còn thiếu, VD "Thêm số điện thoại liên hệ". Chỉ hiện khi còn thiếu và chưa gửi */}
        {ob.missing.length && !submitted && !approved ? (
          <View style={styles.missing}>
            <Text style={styles.missingTitle}>Còn thiếu</Text>
            {ob.missing.map((m) => (
              <View key={m} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <Icon name="circle-small" size={18} color={colors.warning} />
                <Text style={styles.missingText}>{m}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* ===== KHỐI 5: CÁC NÚT ===== */}

        {/* [Nút] 1: GỬI HỒ SƠ (nút to). Chỉ hiện khi chưa gửi và chưa được duyệt */}
        {!submitted && !approved ? (
          <Button
            title={rejected ? 'Gửi lại hồ sơ' : 'Gửi hồ sơ xét duyệt'} // chữ trên nút: bị từ chối thì "Gửi lại hồ sơ", còn lại "Gửi hồ sơ xét duyệt"
            icon="send-check-outline"
            size="lg"
            onPress={submit} // bấm nút thì chạy hàm submit (ở trên)
            loading={submitting} // đang gửi thì hiện vòng quay trên nút
            disabled={!ob.can_submit} // chưa đủ 3 bước thì nút mờ, không bấm được
          />
        ) : null}

        {/* [Nút] 2: "Vào trang chủ". Chỉ hiện khi đã gửi hồ sơ (đang chờ duyệt); bấm thì chạy hàm close */}
        {submitted ? <Button title="Vào trang chủ" icon="home-outline" variant="secondary" size="lg" onPress={close} /> : null}

        {/* [Nút] 3: "Để sau, vào app trước" (chữ, không có viền). Chỉ hiện khi chưa gửi và chưa được duyệt; bấm thì chạy hàm close (giống nút X) */}
        {!submitted && !approved ? (
          <Button title="Để sau, vào app trước" variant="ghost" onPress={close} />
        ) : null}

        {/* ===== KHỐI 6: GIỚI THIỆU (cuối màn, chỉ để đọc, không bấm được) ===== */}
        {/* [Chữ] "Làm việc với Thợ Nhanh thế nào?" */}
        <Text style={styles.howTitle}>Làm việc với Thợ Nhanh thế nào?</Text>
        {/* [Khung] khung trắng 4 dòng có icon: Bật nhận đơn / Nhận lời mời / Đến & sửa chữa / Nhận tiền. Nội dung viết cố định ngay dưới đây */}
        <View style={styles.how}>
          {[
            ['toggle-switch-outline', 'Bật nhận đơn', 'App gửi vị trí để hệ thống ghép đơn gần bạn'],
            ['bell-ring-outline', 'Nhận lời mời', 'Xem việc, khoảng cách, thu nhập rồi bấm Nhận'],
            ['motorbike', 'Đến & sửa chữa', 'Cập nhật tiến độ, chụp ảnh trước/sau'],
            ['cash-multiple', 'Nhận tiền', 'Khách trả qua MoMo / VNPay, tiền vào ví, rút về ngân hàng'],
          ].map(([icon, t, d]) => (
            <View key={t} style={styles.howItem}>
              <View style={[styles.howIcon, { backgroundColor: op(colors.primary, 0.1) }]}>
                <Icon name={icon as IconName} size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.howT}>{t}</Text>
                <Text style={styles.howD}>{d}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

// ===== KIỂU DÁNG (màu, cỡ chữ, khoảng cách) =====
const styles = StyleSheet.create({
  head: { paddingHorizontal: 20, paddingBottom: 22, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hello: { color: 'rgba(255,255,255,0.75)', fontSize: 13 },
  name: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  headTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginTop: 16 },
  progress: { flexDirection: 'row', gap: 6, marginTop: 14 },
  progressSeg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  body: { padding: 16, gap: 12, paddingBottom: 40 },
  waiting: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.warningBg, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.warningSoft },
  waitTitle: { fontSize: 15, fontWeight: '800', color: colors.warning },
  waitSub: { fontSize: 13, color: colors.body, marginTop: 2, lineHeight: 18 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line },
  stepIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  stepSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  missing: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, gap: 2 },
  missingTitle: { fontSize: 13, fontWeight: '800', color: colors.warning, marginBottom: 4 },
  missingText: { fontSize: 13, color: colors.body },
  howTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 10 },
  how: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, gap: 14 },
  howItem: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  howIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  howT: { fontSize: 14, fontWeight: '700', color: colors.text },
  howD: { fontSize: 12, color: colors.muted, marginTop: 1 },
});
