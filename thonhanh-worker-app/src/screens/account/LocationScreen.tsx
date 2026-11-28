/**
 * Vị trí của tôi: vị trí máy chủ đang dùng để ghép đơn (workers.current_location), địa chỉ dạng chữ và lúc cập nhật.  [B]
 * Bình thường app tự gửi vị trí khi đang nhận đơn / đang làm đơn (hooks/useLocation.ts);
 * nút "Cập nhật vị trí" gửi ngay.
 * Địa chỉ chữ lấy bằng dịch ngược toạ độ (reverse geocoding) của chính điện thoại (expo-location: Android dùng
 * Geocoder của Google Play Services, iPhone dùng Apple), không cần khoá API, không qua máy chủ.
 */
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { useQueryClient } from '@tanstack/react-query';
import { api, errMsg, qk } from '../../api';
import { useWorkerMe } from '../../auth/AuthContext';
import { Card } from '../../components/Bits';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { AppMap } from '../../components/map/AppMap';
import { useOverlay } from '../../components/Overlay';
import { Header, Screen } from '../../components/Screen';
import { StateView } from '../../components/StateView';
import { Text } from '../../components/Text';
import { getCoords, type Coords } from '../../hooks/useLocation';
import { colors } from '../../theme';
import { timeAgo } from '../../utils/format';

const HOAN_KIEM = { latitude: 21.0285, longitude: 105.8542 };

/** Plus Code của Google (VD "XR4Q+5X4") — mã toạ độ, người dùng không hiểu nên bỏ */
const PLUS_CODE = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{0,3}\s*/i;

/** Địa chỉ gọn từ kết quả dịch ngược: bỏ Plus Code, mã bưu chính và ", Việt Nam" */
function addressText(a: Location.LocationGeocodedAddress): string {
  if (a.formattedAddress) {
    return a.formattedAddress
      .split(',')
      .map((x) => x.trim().replace(PLUS_CODE, '').replace(/\s*\d{5,6}$/, ''))
      .filter((x) => x && !/^(Việt Nam|Vietnam)$/i.test(x))
      .join(', ');
  }
  const street = [a.streetNumber, a.street].filter(Boolean).join(' ');
  const name = a.name && !PLUS_CODE.test(a.name) ? a.name : null;
  return [street || name, a.district, a.subregion, a.city ?? a.region]
    .filter((x, i, arr) => x && arr.indexOf(x) === i)
    .join(', ');
}

export default function LocationScreen() {
  const me = useWorkerMe();
  const qc = useQueryClient();
  const ui = useOverlay();
  const [pos, setPos] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [onMap, setOnMap] = useState(false);
  const [address, setAddress] = useState<string | null>(null); // null = đang tìm, '' = không tìm được

  const lat = pos?.latitude;
  const lng = pos?.longitude;
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    let alive = true;
    setAddress(null);
    Location.getForegroundPermissionsAsync()
      .then((p) => (p.granted ? Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }) : []))
      .then((r) => alive && setAddress(r[0] ? addressText(r[0]) : ''))
      .catch(() => alive && setAddress(''));
    return () => {
      alive = false;
    };
  }, [lat, lng]);

  useEffect(() => {
    const loc = me.data?.profile.location;
    if (loc) setPos({ latitude: loc.latitude, longitude: loc.longitude });
  }, [me.data]);

  if (!me.data) {
    return (
      <Screen>
        <Header title="Vị trí của tôi" />
        <StateView loading={me.isLoading} error={me.error ? errMsg(me.error) : null} />
      </Screen>
    );
  }

  const center = pos ?? HOAN_KIEM;
  const updatedAt = me.data.profile.location?.updated_at;

  const save = async (c: Coords, msg: string) => {
    setPos(c);
    await api.updateLocation(c.latitude, c.longitude);
    void qc.invalidateQueries({ queryKey: qk.me });
    void qc.invalidateQueries({ queryKey: qk.home });
    ui.toast(msg);
  };

  const locate = async () => {
    setLocating(true);
    try {
      await save(await getCoords(), 'Đã cập nhật vị trí');
    } catch (e) {
      void ui.alert('Không lấy được vị trí', errMsg(e), 'warning');
    } finally {
      setLocating(false);
    }
  };

  return (
    <Screen>
      <Header title="Vị trí của tôi" />
      <ScrollView contentContainerStyle={styles.body} scrollEnabled={!onMap}>
        <AppMap
          height={320}
          style={{ borderRadius: 20 }}
          onTouchActive={setOnMap}
          data={{
            markers: [{ id: 'me', lat: center.latitude, lng: center.longitude, kind: 'worker' }],
            fit: true,
            zoom: 15,
            fitKey: `${center.latitude.toFixed(5)}-${center.longitude.toFixed(5)}`,
          }}
        />
        <Card style={{ gap: 10 }}>
          {pos ? (
            <View style={styles.addrRow}>
              <Icon name="map-marker-outline" size={22} color={colors.primary} />
              <Text style={styles.addr}>{address === null ? 'Đang tìm địa chỉ' : address || 'Chưa xác định được địa chỉ'}</Text>
            </View>
          ) : null}
          <Text style={styles.label}>{updatedAt ? `Cập nhật ${timeAgo(updatedAt)}` : 'Chưa có vị trí'}</Text>
          <Button title="Cập nhật vị trí" icon="crosshairs-gps" variant="secondary" onPress={locate} loading={locating} />
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 12, paddingBottom: 40 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted },
  addrRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  addr: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text, lineHeight: 21 },
});
