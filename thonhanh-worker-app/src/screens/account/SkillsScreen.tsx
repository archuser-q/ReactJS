/*
TÓM TẮT FILE SkillsScreen.tsx (màn Nhóm dịch vụ nhận làm, Bước 2 của Hoàn thiện hồ sơ; cũng mở được từ màn Tài khoản):
- Thợ chọn các NHÓM việc mình làm được. Hệ thống chỉ mời thợ những đơn thuộc các nhóm này.
- Dữ liệu: hồ sơ thợ (nhóm đã chọn, số năm kinh nghiệm) + danh mục (các nhóm, các dịch vụ cụ thể và giá).
- 2 chế độ: XEM (đã chọn rồi: "Đang nhận" / "Chưa nhận" + nút "Sửa nhóm dịch vụ") và SỬA (tick chọn nhóm + nút Lưu).
  Thợ chưa chọn nhóm nào (đang làm hồ sơ) thì vào thẳng chế độ sửa.
- Bấm "Lưu (n nhóm)" -> hàm save gửi danh sách nhóm lên máy chủ -> đang làm hồ sơ thì quay về Hoàn thiện hồ sơ (Bước 2 hiện ✓).
- API: GET /api/worker/me · GET /api/worker/catalog/categories · GET /api/worker/catalog/services · PUT /api/worker/skills
*/
import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errMsg, qk } from '../../api';
import { useWorkerMe } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { useOverlay } from '../../components/Overlay';
import { Header, Screen } from '../../components/Screen';
import { StateView } from '../../components/StateView';
import type { ScreenProps } from '../../navigation/types';
import { colors, radius } from '../../theme';
import { money, serviceIcon } from '../../utils/format';

const SHOW_SERVICES = 4; //mỗi nhóm hiện trước 4 dịch vụ, còn lại phải bấm "Xem thêm"

type Picked = Set<number>; // category_id (danh sách id các nhóm dịch vụ)

//2 danh sách nhóm có giống hệt nhau không. Dùng ở: dirty (nút Lưu sáng hay mờ)
const sameSkills = (a: Picked, b: Picked) => a.size === b.size && [...a].every((id) => b.has(id));
//đổi số năm thành chữ: 0 -> "Dưới 1 năm", 3 -> "3 năm". Dùng ở: khung Kinh nghiệm (experience)
const yearsText = (y: number) => (y === 0 ? 'Dưới 1 năm' : `${y} năm`);

/**
 * Nhóm dịch vụ (danh mục) thợ nhận làm. Hệ thống chỉ gửi đơn thuộc các nhóm đã chọn.
 * Số năm kinh nghiệm thợ tự khai là 1 con số chung (sửa ở Thông tin cá nhân), chỉ để khách / admin tham khảo;
 * tiêu chí Kinh nghiệm khi ghép đơn dùng số đơn đã hoàn thành cùng nhóm trên hệ thống.
 *
 * Mặc định ở chế độ XEM (chạm nhầm khi cuộn không đổi gì); bấm "Sửa" mới tick chọn nhóm,
 * "Lưu" chỉ bật khi có thay đổi. Thợ chưa chọn nhóm nào (đang làm hồ sơ) thì vào thẳng chế độ sửa.
 */
export default function SkillsScreen({ navigation }: ScreenProps<'Skills'>) {
  // ===== DỮ LIỆU: lấy từ đâu =====
  const me = useWorkerMe(); //hồ sơ thợ (hàm useWorkerMe trong AuthContext.tsx, GET /api/worker/me): lấy các nhóm thợ ĐÃ CHỌN (me.data.skills) và số năm kinh nghiệm
  const qc = useQueryClient();
  const ui = useOverlay();
  //danh mục dịch vụ: gọi 2 hàm trong src/api/index.ts
  //  api.categories (GET /api/worker/catalog/categories) = danh sách các NHÓM dịch vụ (tên nhóm, mô tả)
  //  api.services   (GET /api/worker/catalog/services)   = các DỊCH VỤ CỤ THỂ của mọi nhóm (tên dịch vụ, giá, đơn vị)
  const catalog = useQuery({
    queryKey: qk.catalog,
    queryFn: async () => ({ categories: await api.categories(), services: await api.services() }), //Hàm api.categories() để lấy các nhóm dịch vụ và api.services() để lấy các dịch vụ cụ thể trong từng nhóm
    staleTime: 5 * 60_000, //trong 5 phút mở lại màn thì dùng lại danh mục cũ, không hỏi lại máy chủ (danh mục ít khi đổi)
  });
  const [picked, setPicked] = useState<Picked>(new Set()); //các nhóm ĐANG ĐƯỢC TICK trên màn (chưa chắc đã lưu)
  const [editing, setEditing] = useState<boolean | null>(null); // null = chưa biết (đang tải hồ sơ). true = chế độ SỬA (tick chọn), false = chế độ XEM
  const [firstTime, setFirstTime] = useState(false); //thợ chưa từng chọn nhóm nào (đang làm hồ sơ) -> vào thẳng chế độ sửa, lưu xong quay về Hoàn thiện hồ sơ
  const [expanded, setExpanded] = useState<Set<number>>(new Set()); //các nhóm đang bấm "Xem thêm" (hiện đủ dịch vụ)
  const [busy, setBusy] = useState(false); //đang lưu hay không (để nút Lưu hiện vòng quay)

  //saved = các nhóm ĐÃ LƯU trên máy chủ (lấy từ hồ sơ me.data.skills). So với picked để biết có thay đổi chưa
  const saved: Picked = useMemo(() => new Set((me.data?.skills ?? []).map((s) => s.category_id)), [me.data]);

  //hồ sơ về tới thì: lần đầu quyết định mở chế độ nào (chưa có nhóm nào -> chế độ sửa, có rồi -> chế độ xem);
  //đang ở chế độ xem thì các ô tick = đúng như đã lưu
  useEffect(() => {
    if (!me.data) return;
    if (editing === null) {
      const none = me.data.skills.length === 0;
      setFirstTime(none);
      setEditing(none);
    }
    if (!editing) setPicked(new Set(saved));
  }, [me.data, saved, editing]);

  //groups = ghép mỗi nhóm với các dịch vụ cụ thể của nhóm đó (bỏ nhóm không có dịch vụ nào). Cả màn hiện theo groups
  const groups = useMemo(() => {
    if (!catalog.data) return [];
    return catalog.data.categories
      .map((c) => ({ ...c, services: catalog.data.services.filter((s) => s.category_id === c.id) }))
      .filter((g) => g.services.length);
  }, [catalog.data]);

  if (!catalog.data || !me.data || editing === null) { //chưa có đủ dữ liệu (đang tải / lỗi mạng) thì chỉ hiện tiêu đề + vòng quay / thông báo lỗi
    return (
      <Screen>
        <Header title="Nhóm dịch vụ nhận làm" />
        <StateView
          loading={catalog.isLoading || me.isLoading}
          error={catalog.error ? errMsg(catalog.error) : me.error ? errMsg(me.error) : null}
          onRetry={() => void catalog.refetch()}
        />
      </Screen>
    );
  }

  const dirty = !sameSkills(picked, saved); //đang tick khác với đã lưu không. Dùng ở: nút Lưu (chưa đổi gì thì mờ), hàm cancelEdit
  const years = me.data.profile.experience_years; //số năm kinh nghiệm (hiện ở khung Kinh nghiệm)

  // ===== HÀM toggle: tick / bỏ tick 1 nhóm =====
  // CHẠY KHI: bấm vào phần đầu thẻ của một nhóm (tên nhóm, ô tick) ở chế độ sửa
  // LÀM GÌ: nhóm đang tick thì khi ấn vào ô sẽ bỏ tick, chưa tick thì ấn vào sẽ tick (chỉ đổi trên màn, chưa lưu lên máy chủ)
  const toggle = (id: number) =>
    setPicked((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id); //nhóm này đang có trong danh sách thì xoá ra, tức bỏ tick
      else n.add(id); //chưa có thì thêm vào, tức tick
      return n; //danh sách mới này thành picked
    });
  //HÀM toggleExpand: CHẠY KHI bấm "Xem thêm n dịch vụ" / "Thu gọn" ở cuối một nhóm -> mở / đóng danh sách đủ dịch vụ của nhóm đó
  const toggleExpand = (id: number) => setExpanded((x) => (x.has(id) ? new Set([...x].filter((i) => i !== id)) : new Set(x).add(id)));

  // ===== HÀM cancelEdit: thoát chế độ sửa mà không lưu =====
  // CHẠY KHI: bấm nút "Để sau" / "Huỷ" (dưới cùng) hoặc nút ← (trên cùng) ở chế độ sửa
  // LÀM GÌ: có tick thay đổi mà chưa lưu thì hỏi "Bỏ thay đổi?"; đang làm hồ sơ thì quay về Hoàn thiện hồ sơ;
  //         không thì trả các ô tick về như đã lưu và chuyển về chế độ xem
  const cancelEdit = async () => {
    if (dirty && !(await ui.confirm({ title: 'Bỏ thay đổi?', message: 'Các nhóm dịch vụ vừa chọn sẽ không được lưu.', confirmText: 'Bỏ thay đổi', tone: 'danger' }))) return;
    if (firstTime) return void navigation.goBack();
    setPicked(new Set(saved));
    setEditing(false);
  };

  // ===== HÀM save: lưu các nhóm đã tick =====
  // CHẠY KHI: bấm nút "Lưu (n nhóm)" (dưới cùng) ở chế độ sửa
  const save = async () => {
    //chưa tick nhóm nào -> hộp vàng nhắc, dừng
    if (!picked.size) return void ui.alert('Chưa chọn nhóm dịch vụ', 'Chọn ít nhất 1 nhóm dịch vụ bạn làm được.', 'warning');
    setBusy(true);
    try {
      await api.setSkills([...picked]); //gọi hàm setSkills trong src/api/index.ts, gửi danh sách id các nhóm đã tick lên máy chủ (PUT /api/worker/skills)
      await qc.invalidateQueries({ queryKey: qk.me }); //hỏi lại hồ sơ thợ, để màn Hoàn thiện hồ sơ biết Bước 2 đã xong
      ui.toast(`Đã lưu ${picked.size} nhóm dịch vụ`); //thông báo nhỏ, tự biến mất
      if (firstTime) navigation.goBack(); // đang làm hồ sơ: quay lại danh sách các bước (Bước 2 hiện ✓)
      else setEditing(false); //không thì về chế độ xem
    } catch (e) {
      void ui.alert('Chưa lưu được', errMsg(e), 'danger'); //máy chủ từ chối (VD nhóm đã ngừng hoạt động) -> hộp đỏ ghi lý do
    } finally {
      setBusy(false); //dù thành công hay lỗi, cuối cùng tắt vòng quay
    }
  };

  // Số năm kinh nghiệm chung: 1 chỗ sửa duy nhất là Thông tin cá nhân
  //experience = [Khung + Nút] KHUNG KINH NGHIỆM ở đầu màn: icon cặp, chữ "Kinh nghiệm làm nghề: 3 năm", chữ nhỏ "Áp dụng cho mọi nhóm bạn nhận làm",
  //  chữ "Đổi" bên phải. Bấm cả khung -> sang màn Thông tin cá nhân. Dùng ở: đầu cả 2 chế độ (xem và sửa)
  const experience = (
    <Pressable onPress={() => navigation.navigate('PersonalInfo')} style={styles.exp} accessibilityRole="button" accessibilityLabel="Sửa số năm kinh nghiệm">
      <View style={[styles.icon, { backgroundColor: colors.primaryLight }]}>
        <Icon name="briefcase-clock-outline" size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.expTitle}>Kinh nghiệm làm nghề: {yearsText(years)}</Text>
        <Text style={styles.price}>Áp dụng cho mọi nhóm bạn nhận làm</Text>
      </View>
      <Text style={styles.more}>Đổi</Text>
    </Pressable>
  );

  //serviceRows = CÁC DÒNG DỊCH VỤ bên trong thẻ của 1 nhóm. Dùng ở: thẻ nhóm ở cả 2 chế độ
  //  mỗi dòng: [Hình] icon nhỏ · [Chữ] tên dịch vụ · [Chữ] giá bên phải (VD "150.000đ/cái"); nhóm chưa tick thì chữ màu xám
  //  quá 4 dịch vụ thì dòng cuối là [Nút] "Xem thêm n dịch vụ" / "Thu gọn" (chạy toggleExpand)
  const serviceRows = (g: (typeof groups)[number], on: boolean) => {
    const open = expanded.has(g.id);
    const shown = open ? g.services : g.services.slice(0, SHOW_SERVICES);
    return (
      <>
        {shown.map((s) => (
          <View key={s.id} style={[styles.item, styles.line]}>
            <Icon name={serviceIcon(s.name)} size={16} color={on ? colors.primary : colors.faint} />
            <Text style={[styles.name, !on && { color: colors.muted }]} numberOfLines={1}>
              {s.name}
            </Text>
            <Text style={styles.price}>
              {money(s.base_price)}
              {s.unit ? `/${s.unit}` : ''}
            </Text>
          </View>
        ))}
        {g.services.length > SHOW_SERVICES ? (
          <Pressable onPress={() => toggleExpand(g.id)} style={[styles.item, styles.line]} hitSlop={4}>
            <Text style={styles.more}>{open ? 'Thu gọn' : `Xem thêm ${g.services.length - SHOW_SERVICES} dịch vụ`}</Text>
          </Pressable>
        ) : null}
      </>
    );
  };

  // ── Chế độ xem ────────────────────────────────────────────────────────────
  // (thợ đã chọn nhóm rồi: chỉ xem, muốn đổi thì bấm "Sửa nhóm dịch vụ")
  // key khác nhau cho 2 chế độ: dựng mới cây giao diện khi đổi chế độ, không tái dùng nút "Huỷ"/"Lưu"
  // làm nút "Sửa" (Android có lúc không vẽ lại chữ trong nút được tái dùng).
  if (!editing) {
    const mine = groups.filter((g) => saved.has(g.id)); //các nhóm đang nhận
    const others = groups.filter((g) => !saved.has(g.id)); //các nhóm chưa nhận
    return (
      <Screen key="view">
        {/* [Nút + Chữ] thanh tiêu đề: nút ← + chữ "Nhóm dịch vụ nhận làm" + chữ nhỏ "2/6 nhóm" (đang nhận / tổng số nhóm) */}
        <Header title="Nhóm dịch vụ nhận làm" subtitle={`${mine.length}/${groups.length} nhóm`} />
        <ScrollView
          contentContainerStyle={styles.body}
          refreshControl={
            <RefreshControl refreshing={me.isRefetching} onRefresh={() => void Promise.all([me.refetch(), catalog.refetch()])} tintColor={colors.primary} />
          }
        >
          {/* KHỐI 1: khung Kinh nghiệm (bấm -> màn Thông tin cá nhân) */}
          {experience}
          {/* KHỐI 2: thẻ các NHÓM ĐANG NHẬN: [Hình] icon nhóm · [Chữ] tên nhóm + mô tả · [Hình] dấu ✓ tròn bên phải · các dòng dịch vụ */}
          {mine.map((g) => (
            <View key={g.id} style={styles.group}>
              <View style={styles.groupHead}>
                <View style={[styles.icon, { backgroundColor: colors.primaryLight }]}>
                  <Icon name={serviceIcon(g.name)} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupTitle}>{g.name}</Text>
                  <Text style={styles.price}>{g.description || `${g.services.length} dịch vụ`}</Text>
                </View>
                <Icon name="check-circle" size={22} color={colors.primary} />
              </View>
              {serviceRows(g, true)}
            </View>
          ))}
          {/* KHỐI 3: [Khung] "Chưa nhận": tên các nhóm chưa nhận + số dịch vụ, chữ xám. Chỉ hiện khi còn nhóm chưa nhận */}
          {others.length ? (
            <View style={styles.others}>
              <Text style={styles.othersTitle}>Chưa nhận</Text>
              {others.map((g) => (
                <View key={g.id} style={styles.otherRow}>
                  <Icon name={serviceIcon(g.name)} size={16} color={colors.faint} />
                  <Text style={styles.otherName}>{g.name}</Text>
                  <Text style={styles.price}>{g.services.length} dịch vụ</Text>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
        {/* [Nút] "Sửa nhóm dịch vụ" (dưới cùng): bấm -> chuyển sang chế độ sửa */}
        <View style={styles.footer}>
          <Button title="Sửa nhóm dịch vụ" icon="pencil-outline" variant="secondary" onPress={() => setEditing(true)} size="lg" />
        </View>
      </Screen>
    );
  }

  // ── Chế độ sửa ────────────────────────────────────────────────────────────
  // (lần đầu làm hồ sơ, hoặc sau khi bấm "Sửa nhóm dịch vụ": tick chọn nhóm rồi bấm Lưu)
  return (
    <Screen key="edit">
      {/* [Nút + Chữ] thanh tiêu đề: "Chọn nhóm dịch vụ" (lần đầu) hoặc "Sửa nhóm dịch vụ" + chữ nhỏ "Đã chọn n nhóm · chưa lưu"; nút ← chạy cancelEdit */}
      <Header
        title={firstTime ? 'Chọn nhóm dịch vụ' : 'Sửa nhóm dịch vụ'}
        subtitle={`Đã chọn ${picked.size} nhóm${dirty && !firstTime ? ' · chưa lưu' : ''}`}
        onBack={cancelEdit}
      />
      <ScrollView contentContainerStyle={styles.body}>
        {/* KHỐI 1: khung Kinh nghiệm (bấm -> màn Thông tin cá nhân) */}
        {experience}
        {/* KHỐI 2: thẻ của TẤT CẢ các nhóm, nhóm đang tick thì viền xanh */}
        {groups.map((g) => {
          const on = picked.has(g.id);
          return (
            <View key={g.id} style={[styles.group, on && styles.groupOn]}>
              {/* [Nút] phần đầu thẻ: [Hình] icon nhóm · [Chữ] tên nhóm + mô tả · [Hình] ô tick bên phải. Bấm -> chạy toggle (tick / bỏ tick) */}
              <Pressable onPress={() => toggle(g.id)} style={styles.groupHead} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                <View style={[styles.icon, { backgroundColor: on ? colors.primaryLight : colors.line }]}>
                  <Icon name={serviceIcon(g.name)} size={20} color={on ? colors.primary : colors.faint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupTitle}>{g.name}</Text>
                  <Text style={styles.price}>{g.description || `${g.services.length} dịch vụ`}</Text>
                </View>
                <Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} size={26} color={on ? colors.primary : colors.faint} />
              </Pressable>

              {/* các dòng dịch vụ của nhóm (serviceRows) */}
              {serviceRows(g, on)}
            </View>
          );
        })}
      </ScrollView>
      {/* KHỐI 3: 2 NÚT DƯỚI CÙNG */}
      {/* [Nút] "Để sau" (lần đầu) / "Huỷ": chạy cancelEdit.  [Nút] "Lưu (n nhóm)": chạy save; mờ khi chưa đổi gì hoặc chưa tick nhóm nào */}
      <View style={[styles.footer, styles.footerRow]}>
        <Button title={firstTime ? 'Để sau' : 'Huỷ'} variant="outline" onPress={cancelEdit} size="lg" style={{ flex: 1 }} />
        <Button title={`Lưu (${picked.size} nhóm)`} onPress={save} loading={busy} disabled={!dirty || !picked.size} size="lg" style={{ flex: 2 }} />
      </View>
    </Screen>
  );
}

// ===== KIỂU DÁNG (màu, cỡ chữ, khoảng cách) =====
const styles = StyleSheet.create({
  body: { padding: 16, gap: 14, paddingBottom: 24 },
  group: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  groupOn: { borderColor: colors.primary },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  groupTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  exp: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 12 },
  expTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  name: { flex: 1, fontSize: 14, color: colors.text },
  price: { fontSize: 12, color: colors.faint },
  more: { fontSize: 13, color: colors.primary, fontWeight: '700' },
  others: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 10, gap: 4 },
  othersTitle: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 2 },
  otherRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  otherName: { flex: 1, fontSize: 14, color: colors.muted },
  footer: { padding: 16, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line },
  footerRow: { flexDirection: 'row', gap: 10 },
});
