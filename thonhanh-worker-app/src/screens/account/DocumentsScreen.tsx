/*
TÓM TẮT FILE DocumentsScreen.tsx (màn Giấy tờ xác minh, Bước 3 của Hoàn thiện hồ sơ; cũng mở được từ màn Tài khoản):
- Thợ tải lên 3 ảnh BẮT BUỘC (CCCD mặt trước, CCCD mặt sau, ảnh chân dung) + chứng chỉ nghề (không bắt buộc, tối đa 5),
  rồi bấm "Gửi hồ sơ xét duyệt" để admin duyệt.
- Dữ liệu: chỉ lấy từ hồ sơ thợ (GET /api/worker/me): các ảnh đã tải (me.data.documents), trạng thái hồ sơ (review_state),
  lý do bị từ chối, gửi hồ sơ được chưa (me.data.onboarding).
- Màn hiện khác nhau theo trạng thái hồ sơ (review_state):
    not_submitted = chưa gửi · pending = đã gửi, chờ admin duyệt · rejected = bị từ chối, sửa rồi gửi lại · approved = đã duyệt
  Chưa được duyệt: tải / thay / gỡ ảnh rồi gửi hồ sơ.
  Đã được duyệt: muốn đổi ảnh thì bấm "Gửi ảnh mới để cập nhật" (ảnh cũ vẫn dùng tới khi admin duyệt ảnh mới).
- Bấm tải ảnh -> hàm add: chọn ảnh -> tải file ảnh lên máy chủ (POST /api/uploads) -> lưu đường dẫn ảnh vào hồ sơ (POST /api/worker/documents)
- Bấm gỡ ảnh -> hàm remove (DELETE /api/worker/documents/:id)
- Bấm "Gửi hồ sơ xét duyệt" -> hàm submit (POST /api/worker/verification/submit)
- API: GET /api/worker/me · POST /api/uploads · POST /api/worker/documents · DELETE /api/worker/documents/:id · POST /api/worker/verification/submit
*/
import { useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { useQueryClient } from '@tanstack/react-query';
import { api, errMsg, qk, type DocType, type ReviewState, type WorkerDocument } from '../../api';
import { useWorkerMe } from '../../auth/AuthContext';
import { Banner, Tag } from '../../components/Bits';
import { Button } from '../../components/Button';
import { Icon, type IconName } from '../../components/Icon';
import { mediaUri } from '../../config/env';
import { useOverlay } from '../../components/Overlay';
import { useUploadImages } from '../../components/Photos';
import { useRefetchOnFocus } from '../../hooks/useRefetchOnFocus';
import { Header, Screen } from '../../components/Screen';
import { StateView } from '../../components/StateView';
import type { ScreenProps } from '../../navigation/types';
import { colors, radius } from '../../theme';
import { fmtAt } from '../../utils/format';

//3 loại ảnh BẮT BUỘC. Mỗi loại: type (tên lưu trong CSDL, cột doc_type) · label (tên hiện trên thẻ) · guide (hướng dẫn chụp, chữ nhỏ dưới tên) · icon
//Dùng ở: KHỐI 2 (mỗi loại 1 thẻ)
const REQUIRED: { type: DocType; label: string; guide: string; icon: IconName }[] = [
  { type: 'id_card_front', label: 'CCCD mặt trước', guide: 'Chụp thẳng, đủ 4 góc, không lóa sáng', icon: 'card-account-details-outline' },
  { type: 'id_card_back', label: 'CCCD mặt sau', guide: 'Thấy rõ chip và mã QR', icon: 'card-bulleted-outline' },
  { type: 'portrait', label: 'Ảnh chân dung', guide: 'Rõ mặt, không đeo kính râm/khẩu trang', icon: 'face-recognition' },
];

/** Khớp MAX_CERTIFICATES của backend */
const MAX_CERTS = 5; //tối đa 5 chứng chỉ. Dùng ở: chữ "2/5" và nút "Thêm chứng chỉ" (KHỐI 3)

//4 kiểu NHÃN TRẠNG THÁI của 1 ảnh (chữ + màu + icon). Dùng ở: hàm tagOf
type TagInfo = { label: string; color: string; icon: IconName };
const TAG = {
  valid: { label: 'Hợp lệ', color: colors.success, icon: 'check-circle' },
  waiting: { label: 'Chờ duyệt', color: colors.warning, icon: 'clock-outline' },
  rejected: { label: 'Bị từ chối', color: colors.danger, icon: 'close-circle' },
  uploaded: { label: 'Đã tải lên', color: colors.primary, icon: 'check' },
} satisfies Record<string, TagInfo>;

/**
 * Nhãn của 1 ảnh giấy tờ. "Hợp lệ" chỉ hiện khi CẢ HỒ SƠ đang được duyệt: hồ sơ bị từ chối / bỏ duyệt
 * thì ảnh không còn được coi là hợp lệ nữa (kể cả khi CSDL còn ghi approved), tránh thợ hiểu nhầm.
 *  - not_submitted / rejected: ảnh chưa (gửi lại) xét  -> "Đã tải lên"
 *  - pending (đã gửi hồ sơ)                         -> "Chờ duyệt"
 *  - approved: ảnh đã duyệt -> "Hợp lệ", ảnh cập nhật gửi sau -> "Chờ duyệt"
 */
//HÀM tagOf: chọn nhãn cho 1 ảnh. Dùng ở: nhãn bên phải mỗi thẻ ảnh bắt buộc (KHỐI 2) và nhãn mỗi dòng chứng chỉ (KHỐI 3)
function tagOf(d: WorkerDocument, state: ReviewState): TagInfo {
  if (d.status === 'rejected') return TAG.rejected;
  if (state === 'approved') return d.status === 'approved' ? TAG.valid : TAG.waiting;
  if (state === 'pending') return TAG.waiting;
  return TAG.uploaded;
}

/**
 * Giấy tờ xác minh.  [B]
 * Chưa được duyệt: tải / thay / gỡ ảnh rồi gửi hồ sơ.
 * Đã được duyệt: gửi ảnh mới để cập nhật (ảnh cũ dùng tới khi ảnh mới được duyệt), thêm / gỡ chứng chỉ.
 */
export default function DocumentsScreen({ navigation }: ScreenProps<'Documents'>) {
  // ===== DỮ LIỆU: lấy từ đâu =====
  const me = useWorkerMe(); //hồ sơ thợ (hàm useWorkerMe trong AuthContext.tsx, GET /api/worker/me): các ảnh đã tải, trạng thái hồ sơ
  const qc = useQueryClient();
  const ui = useOverlay();
  const upload = useUploadImages(); //công cụ chọn ảnh + tải ảnh lên máy chủ (hàm useUploadImages trong components/Photos.tsx). Dùng ở: hàm add
  const [busyType, setBusyType] = useState<DocType | null>(null); //loại ảnh đang tải lên (nút của loại đó hiện vòng quay); null = không tải gì
  const [submitting, setSubmitting] = useState(false); //đang gửi hồ sơ hay không (nút "Gửi hồ sơ xét duyệt" hiện vòng quay)
  useRefetchOnFocus(me.refetch); //mỗi lần quay lại màn này thì hỏi lại hồ sơ, để thấy ngay khi admin vừa duyệt / từ chối

  //chưa có hồ sơ (đang tải / lỗi mạng) thì chỉ hiện tiêu đề + vòng quay / thông báo lỗi + nút thử lại
  if (!me.data) {
    return (
      <Screen>
        <Header title="Giấy tờ xác minh" />
        <StateView loading={me.isLoading} error={me.error ? errMsg(me.error) : null} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }
  const docs = me.data.documents; // máy chủ trả mới -> cũ
  //docs = TẤT CẢ ảnh giấy tờ của thợ (bảng worker_documents), mới nhất đứng đầu
  const ob = me.data.onboarding; //tình trạng hồ sơ: lý do bị từ chối (reject_reasons), giờ gửi (submitted_at), gửi được chưa (can_submit)
  const state = me.data.profile.review_state; //trạng thái hồ sơ: not_submitted / pending / rejected / approved
  const approved = state === 'approved'; //hồ sơ đã được duyệt chưa
  const certs = docs.filter((d) => d.doc_type === 'certificate'); //các ảnh chứng chỉ (KHỐI 3)
  const certSlots = certs.filter((c) => c.status !== 'rejected').length; //số chứng chỉ tính vào giới hạn 5 (ảnh bị từ chối không tính)

  /**
   * Mỗi loại giấy tờ bắt buộc:
   *  - current: bản đã duyệt mới nhất (đang có hiệu lực) — chỉ khi hồ sơ đang được duyệt
   *  - update : bản gửi sau bản đã duyệt mà chưa duyệt (chờ duyệt / bị từ chối) -> ảnh cũ vẫn dùng tới khi bản này được duyệt
   *  - hồ sơ chưa duyệt (đang làm hồ sơ / bị từ chối / bị bỏ duyệt): dùng bản mới nhất, thay ảnh trực tiếp
   */
  //HÀM slot: tìm các ảnh của 1 loại (VD CCCD mặt trước). Dùng ở: mỗi thẻ ảnh bắt buộc (KHỐI 2)
  //  latest = ảnh mới nhất của loại đó · current = ảnh đã duyệt đang dùng · update = ảnh mới gửi sau ảnh đã duyệt, chưa được duyệt
  const slot = (t: DocType) => {
    const all = docs.filter((d) => d.doc_type === t);
    const current = approved ? (all.find((d) => d.status === 'approved') ?? null) : null;
    const latest = all[0] ?? null;
    const update = current && latest && latest.id !== current.id && latest.status !== 'approved' ? latest : null;
    return { current, update, latest };
  };

  // ===== HÀM add: tải 1 ảnh giấy tờ lên =====
  // CHẠY KHI: bấm "Chụp / tải ảnh", "Thay ảnh khác", "Tải lại ảnh", "Gửi ảnh mới để cập nhật", "Đổi ảnh khác" (KHỐI 2) hoặc "Thêm chứng chỉ" (KHỐI 3)
  // LÀM GÌ: 1. hỏi chụp ảnh mới hay chọn từ thư viện, rồi tải file ảnh lên máy chủ (POST /api/uploads) -> nhận lại đường dẫn ảnh
  //         2. gọi hàm addDocument trong src/api/index.ts, lưu đường dẫn đó vào hồ sơ (POST /api/worker/documents)
  //         3. hỏi lại hồ sơ để màn hiện ảnh mới, rồi hiện thông báo nhỏ
  const add = async (t: DocType, title: string, replacing = false) => {
    setBusyType(t);
    try {
      const [url] = await upload.run({ title }); //1. chọn ảnh + tải file ảnh lên máy chủ (POST /api/uploads), url = đường dẫn ảnh
      if (!url) return; //thợ bấm huỷ, không chọn ảnh -> dừng
      await api.addDocument(t, url); //2. gọi hàm addDocument trong src/api/index.ts, lưu ảnh vào hồ sơ (POST /api/worker/documents)
      await qc.invalidateQueries({ queryKey: qk.me }); //3. hỏi lại hồ sơ thợ, để màn hiện ảnh mới + nhãn mới
      ui.toast(replacing ? 'Đã gửi ảnh mới, chờ duyệt' : 'Đã tải lên, chờ duyệt'); //thông báo nhỏ, tự biến mất
    } catch (e) {
      void ui.alert('Chưa tải lên được', errMsg(e), 'danger'); //máy chủ từ chối hoặc mất mạng -> hộp đỏ ghi lý do
    } finally {
      setBusyType(null); //dù thành công hay lỗi, cuối cùng tắt vòng quay
    }
  };

  // ===== HÀM remove: gỡ 1 ảnh =====
  // CHẠY KHI: bấm "Gỡ ảnh", "Hủy cập nhật" (KHỐI 2) hoặc thùng rác đỏ ở 1 chứng chỉ (KHỐI 3)
  // LÀM GÌ: hỏi xác nhận -> gọi hàm deleteDocument trong src/api/index.ts (DELETE /api/worker/documents/:id) -> hỏi lại hồ sơ -> thông báo "Đã gỡ ảnh"
  const remove = async (d: WorkerDocument, title: string, message?: string) => {
    if (!(await ui.confirm({ title, message, tone: 'danger', confirmText: 'Gỡ ảnh' }))) return; //hộp hỏi "Gỡ ảnh ...?", bấm huỷ thì dừng
    try {
      await api.deleteDocument(d.id); //gọi hàm deleteDocument trong src/api/index.ts, xoá ảnh theo id (DELETE /api/worker/documents/:id)
      await qc.invalidateQueries({ queryKey: qk.me }); //hỏi lại hồ sơ thợ, để ảnh biến mất khỏi màn
      ui.toast('Đã gỡ ảnh', 'info');
    } catch (e) {
      void ui.alert('Chưa gỡ được', errMsg(e), 'danger'); //máy chủ từ chối hoặc mất mạng -> hộp đỏ ghi lý do
    }
  };

  // ===== HÀM submit: gửi hồ sơ cho admin duyệt =====
  // CHẠY KHI: bấm "Gửi hồ sơ xét duyệt" / "Gửi lại hồ sơ" (KHỐI 4, cuối màn)
  // LÀM GÌ: gọi hàm submitVerification trong src/api/index.ts (POST /api/worker/verification/submit) -> máy chủ trả hồ sơ mới
  //         -> ghi đè hồ sơ trên app -> hộp xanh "Đã gửi hồ sơ" -> bấm OK thì quay lại màn trước
  const submit = async () => {
    setSubmitting(true);
    try {
      qc.setQueryData(qk.me, await api.submitVerification()); //gửi hồ sơ; máy chủ trả hồ sơ mới (trạng thái "chờ duyệt") -> ghi đè luôn, không cần hỏi lại
      await ui.alert('Đã gửi hồ sơ', 'Bạn sẽ nhận thông báo khi có kết quả xét duyệt.', 'success');
      navigation.goBack(); //quay lại màn trước (VD Hoàn thiện hồ sơ)
    } catch (e) {
      void ui.alert('Chưa gửi được', errMsg(e), 'danger'); //máy chủ từ chối (VD hồ sơ còn thiếu) -> hộp đỏ ghi lý do
    } finally {
      setSubmitting(false);
    }
  };

  //chữ nhỏ dưới tiêu đề, theo trạng thái hồ sơ
  const subtitle = {
    approved: 'Hồ sơ đã được duyệt',
    pending: 'Đang chờ quản trị viên duyệt',
    rejected: 'Hồ sơ chưa được duyệt',
    not_submitted: 'Bắt buộc để được nhận việc',
  }[state];

  return (
    <Screen>
      {/* [Nút + Chữ] thanh tiêu đề: nút ← + chữ "Giấy tờ xác minh" + chữ nhỏ theo trạng thái (VD "Đang chờ quản trị viên duyệt") */}
      <Header title="Giấy tờ xác minh" subtitle={subtitle} />
      <ScrollView
        contentContainerStyle={styles.body}
        //kéo màn xuống để tải lại hồ sơ
        refreshControl={<RefreshControl refreshing={me.isRefetching} onRefresh={() => void me.refetch()} tintColor={colors.primary} />}
      >
        {/* KHỐI 1: [Khung] thông báo trên cùng (không phải lúc nào cũng hiện):
            - hồ sơ bị từ chối: khung ĐỎ ghi lý do (VD "Hồ sơ bị từ chối: Ảnh CCCD bị mờ")
            - đã gửi, đang chờ duyệt: khung VÀNG "Đã gửi hồ sơ lúc ..." */}
        {state === 'rejected' && ob.reject_reasons.length ? (
          <Banner tone="danger" text={ob.reject_reasons.join('\n')} />
        ) : state === 'pending' ? (
          <Banner tone="warning" icon="clock-outline" text={`Đã gửi hồ sơ lúc ${fmtAt(ob.submitted_at)}`} />
        ) : null}

        {/* KHỐI 2: 3 thẻ ẢNH BẮT BUỘC (CCCD mặt trước, CCCD mặt sau, ảnh chân dung), mỗi loại 1 thẻ */}
        {REQUIRED.map((r) => {
          const { current, update, latest } = slot(r.type);
          const shown = current ?? latest; //ảnh to hiện trong thẻ: đã duyệt thì ảnh đang dùng, chưa duyệt thì ảnh mới nhất
          const st = shown ? tagOf(shown, state) : null; //nhãn trạng thái của ảnh đó
          return (
            <View key={r.type} style={styles.card}>
              {/* Phần đầu thẻ: [Hình] icon bên trái · [Chữ] tên giấy tờ + hướng dẫn chụp ·
                  [Chữ] nhãn bên phải: "Đã tải lên" / "Chờ duyệt" / "Hợp lệ" / "Bị từ chối", chưa có ảnh thì "Chưa có" */}
              <View style={styles.row}>
                <View style={styles.icon}>
                  <Icon name={r.icon} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{r.label}</Text>
                  <Text style={styles.guide}>{r.guide}</Text>
                </View>
                {st ? <Tag label={st.label} color={st.color} icon={st.icon} /> : <Tag label="Chưa có" color={colors.faint} />}
              </View>
              {/* [Hình] ảnh to của giấy tờ (bấm vào để xem phóng to). Chỉ hiện khi đã có ảnh */}
              {shown ? (
                <Pressable onPress={() => ui.viewImage(shown.file_url)}>
                  <Image source={{ uri: mediaUri(shown.file_url) }} style={styles.preview} resizeMode="cover" />
                </Pressable>
              ) : null}

              {/* Phần dưới thẻ: 3 trường hợp
                  (A) hồ sơ ĐÃ DUYỆT + đã gửi ảnh mới chưa được duyệt -> khung nhỏ "Ảnh mới đang chờ duyệt / bị từ chối"
                  (B) hồ sơ ĐÃ DUYỆT, chưa gửi ảnh mới -> nút "Gửi ảnh mới để cập nhật"
                  (C) hồ sơ CHƯA DUYỆT -> nút tải / thay ảnh + nút "Gỡ ảnh" */}
              {current ? (
                update ? (
                  // Đang có bản cập nhật chờ duyệt / bị từ chối
                  // (A) [Khung] nền vàng (chờ duyệt) hoặc đỏ (bị từ chối): [Hình] ảnh mới nhỏ (bấm xem to) · [Chữ] "Ảnh mới đang chờ duyệt" / "Ảnh mới bị từ chối"
                  //     · [Chữ] "Lý do: ..." (khi bị từ chối) · [Nút] "Đổi ảnh khác" (chạy add) · [Nút] chữ đỏ "Hủy cập nhật" (chạy remove, quay về dùng ảnh cũ)
                  <View style={[styles.update, update.status === 'rejected' && styles.updateRejected]}>
                    <Pressable onPress={() => ui.viewImage(update.file_url)}>
                      <Image source={{ uri: mediaUri(update.file_url) }} style={styles.updateImg} />
                    </Pressable>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.updateTitle}>{update.status === 'pending' ? 'Ảnh mới đang chờ duyệt' : 'Ảnh mới bị từ chối'}</Text>
                      {update.status === 'rejected' && update.reject_reason ? <Text style={styles.reason}>Lý do: {update.reject_reason}</Text> : null}
                      <View style={styles.updateBtns}>
                        <Pressable onPress={() => void add(r.type, r.label, true)} disabled={busyType === r.type} hitSlop={6}>
                          <Text style={styles.link}>{busyType === r.type ? 'Đang gửi...' : 'Đổi ảnh khác'}</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => void remove(update, 'Hủy ảnh cập nhật?', 'Bạn tiếp tục dùng ảnh đã duyệt hiện tại.')}
                          hitSlop={6}
                        >
                          <Text style={[styles.link, { color: colors.danger }]}>Hủy cập nhật</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                ) : (
                  // (B) [Nút] "Gửi ảnh mới để cập nhật" (chạy add): ảnh cũ vẫn dùng tới khi admin duyệt ảnh mới
                  <Button
                    title="Gửi ảnh mới để cập nhật"
                    icon="camera-retake-outline"
                    variant="secondary"
                    size="sm"
                    loading={busyType === r.type}
                    onPress={() => void add(r.type, r.label, true)}
                  />
                )
              ) : (
                <>
                  {/* (C) [Chữ] đỏ "Lý do: ..." khi ảnh này bị từ chối */}
                  {latest?.status === 'rejected' && latest.reject_reason ? <Text style={styles.reason}>Lý do: {latest.reject_reason}</Text> : null}
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {/* (C) [Nút] tải ảnh (chạy add): chưa có ảnh -> "Chụp / tải ảnh" (nền xanh); có rồi -> "Thay ảnh khác"; bị từ chối -> "Tải lại ảnh" */}
                    <Button
                      title={latest ? (latest.status === 'rejected' ? 'Tải lại ảnh' : 'Thay ảnh khác') : 'Chụp / tải ảnh'}
                      icon="camera-outline"
                      variant={latest ? 'secondary' : 'primary'}
                      size="sm"
                      loading={busyType === r.type}
                      onPress={() => void add(r.type, r.label)}
                      style={{ flex: 1 }}
                    />
                    {/* (C) [Nút] "Gỡ ảnh" bên phải (chạy remove). Chỉ hiện khi đã có ảnh */}
                    {latest ? (
                      <Button
                        title="Gỡ ảnh"
                        icon="trash-can-outline"
                        variant="outline"
                        size="sm"
                        onPress={() => void remove(latest, `Gỡ ảnh ${r.label}?`, state === 'pending' ? 'Hồ sơ sẽ cần gửi lại.' : undefined)}
                      />
                    ) : null}
                  </View>
                </>
              )}
            </View>
          );
        })}

        {/* KHỐI 3: [Khung] thẻ CHỨNG CHỈ NGHỀ (không bắt buộc) */}
        <View style={styles.card}>
          {/* Phần đầu thẻ: [Hình] icon · [Chữ] "Chứng chỉ nghề" + "Không bắt buộc" · [Chữ] "2/5" bên phải (đã có / tối đa) */}
          <View style={styles.row}>
            <View style={styles.icon}>
              <Icon name="certificate-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Chứng chỉ nghề</Text>
              <Text style={styles.guide}>Không bắt buộc</Text>
            </View>
            <Text style={styles.count}>
              {certSlots}/{MAX_CERTS}
            </Text>
          </View>
          {/* Mỗi chứng chỉ 1 dòng: [Hình] ảnh nhỏ (bấm xem to) · [Chữ] nhãn trạng thái · [Chữ] đỏ lý do bị từ chối · [Nút] thùng rác đỏ bên phải (chạy remove) */}
          {certs.map((c) => (
            <View key={c.id} style={styles.cert}>
              <Pressable onPress={() => ui.viewImage(c.file_url)}>
                <Image source={{ uri: mediaUri(c.file_url) }} style={styles.certImg} />
              </Pressable>
              <View style={{ flex: 1, gap: 4 }}>
                <Tag label={tagOf(c, state).label} color={tagOf(c, state).color} />
                {c.reject_reason ? <Text style={styles.reason}>{c.reject_reason}</Text> : null}
              </View>
              <Pressable
                onPress={() => void remove(c, 'Gỡ chứng chỉ này?', c.status === 'approved' ? 'Chứng chỉ đã duyệt sẽ bị gỡ khỏi hồ sơ của bạn.' : undefined)}
                hitSlop={8}
                accessibilityLabel="Gỡ chứng chỉ"
              >
                <Icon name="trash-can-outline" size={20} color={colors.danger} />
              </Pressable>
            </View>
          ))}
          {/* [Nút] "Thêm chứng chỉ" cuối thẻ (chạy add). Chỉ hiện khi chưa đủ 5 chứng chỉ */}
          {certSlots < MAX_CERTS ? (
            <Button title="Thêm chứng chỉ" icon="plus" variant="secondary" size="sm" loading={busyType === 'certificate'} onPress={() => void add('certificate', 'Chứng chỉ nghề')} />
          ) : null}
        </View>

        {/* KHỐI 4: [Nút] to cuối màn "Gửi hồ sơ xét duyệt" (bị từ chối thì "Gửi lại hồ sơ"), chạy hàm submit.
            Chỉ hiện khi hồ sơ chưa duyệt VÀ ob.can_submit (máy chủ tính: đủ SĐT + nhóm dịch vụ + 3 ảnh bắt buộc, và chưa gửi hoặc đã bị từ chối) */}
        {!approved && ob.can_submit ? (
          <Button title={state === 'rejected' ? 'Gửi lại hồ sơ' : 'Gửi hồ sơ xét duyệt'} icon="send-check-outline" size="lg" onPress={submit} loading={submitting} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 14, gap: 10, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  guide: { fontSize: 12, color: colors.faint, marginTop: 2 },
  preview: { width: '100%', height: 170, borderRadius: radius.md, backgroundColor: colors.line },
  reason: { fontSize: 13, color: colors.danger, fontWeight: '600' },
  cert: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line },
  certImg: { width: 64, height: 48, borderRadius: 8, backgroundColor: colors.line },
  count: { fontSize: 13, fontWeight: '700', color: colors.muted, fontVariant: ['tabular-nums'] },
  update: { flexDirection: 'row', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.warningBg },
  updateRejected: { backgroundColor: colors.dangerBg },
  updateImg: { width: 72, height: 54, borderRadius: 8, backgroundColor: colors.line },
  updateTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  updateBtns: { flexDirection: 'row', gap: 18, marginTop: 4 },
  link: { fontSize: 13, fontWeight: '700', color: colors.primary },
});
