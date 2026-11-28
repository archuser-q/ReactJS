/** Đánh giá từ khách: điểm trung bình, phân bố số sao, danh sách đánh giá (lọc theo số sao).  [B] */
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api, errMsg, qk, type ReviewsPage } from '../../api';
import { Card, StarRating } from '../../components/Bits';
import { ProgressBar } from '../../components/Charts';
import { Chip } from '../../components/Form';
import { Header, Screen } from '../../components/Screen';
import { StateView } from '../../components/StateView';
import { useRefetchOnFocus } from '../../hooks/useRefetchOnFocus';
import { colors } from '../../theme';
import { fmtDate, fmtRating, orderCode } from '../../utils/format';

export default function ReviewsScreen() {
  const [rating, setRating] = useState<number | null>(null);
  const q = useInfiniteQuery({
    queryKey: qk.reviews(rating),
    queryFn: ({ pageParam }) => api.reviews(rating, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last: ReviewsPage) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
  });
  useRefetchOnFocus(q.refetch);
  const first = q.data?.pages[0];
  const summary = first?.summary;
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const maxCount = summary ? Math.max(1, ...Object.values(summary.distribution)) : 1;

  return (
    <Screen>
      <Header title="Đánh giá từ khách" />
      <FlatList
        data={items}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => void q.refetch()} tintColor={colors.primary} />}
        onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && void q.fetchNextPage()}
        ListHeaderComponent={
          summary ? (
            <View style={{ gap: 12, marginBottom: 4 }}>
              <Card style={styles.summary}>
                <View style={{ alignItems: 'center', width: 100 }}>
                  <Text style={styles.avg}>{summary.rating_avg ? fmtRating(summary.rating_avg) : '—'}</Text>
                  <StarRating value={summary.rating_avg ?? 0} size={14} />
                  <Text style={styles.count}>{summary.rating_count} đánh giá</Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  {[5, 4, 3, 2, 1].map((s) => (
                    <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.star}>{s}★</Text>
                      <ProgressBar value={(summary.distribution[String(s)] ?? 0) / maxCount} color={colors.amber} height={7} />
                      <Text style={styles.num}>{summary.distribution[String(s)] ?? 0}</Text>
                    </View>
                  ))}
                </View>
              </Card>
              <View style={styles.chips}>
                <Chip label="Tất cả" selected={rating === null} onPress={() => setRating(null)} />
                {[5, 4, 3, 2, 1].map((s) => (
                  <Chip key={s} label={`${s} sao`} selected={rating === s} onPress={() => setRating(s)} />
                ))}
              </View>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Card style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={styles.cust}>{item.customer_name}</Text>
              <Text style={styles.date}>{fmtDate(item.created_at)}</Text>
            </View>
            <StarRating value={item.rating} />
            {item.comment ? <Text style={styles.comment}>{item.comment}</Text> : <Text style={styles.noComment}>Không có nhận xét</Text>}
            <Text style={styles.svc} numberOfLines={1}>
              {orderCode({ id: item.order_id, code: item.code })} · {item.service_name}
            </Text>
          </Card>
        )}
        ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
        ListEmptyComponent={<StateView loading={q.isLoading} error={q.error ? errMsg(q.error) : undefined} empty="Chưa có đánh giá nào" icon="star-outline" />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avg: { fontSize: 40, fontWeight: '900', color: colors.text, fontVariant: ['tabular-nums'] },
  count: { fontSize: 12, color: colors.faint, marginTop: 4 },
  star: { width: 26, fontSize: 12, color: colors.muted, fontWeight: '700' },
  num: { width: 28, fontSize: 12, color: colors.faint, textAlign: 'right', fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cust: { fontSize: 14, fontWeight: '800', color: colors.text },
  date: { fontSize: 12, color: colors.faint },
  comment: { fontSize: 14, color: colors.body, lineHeight: 20 },
  noComment: { fontSize: 13, color: colors.faint, fontStyle: 'italic' },
  svc: { fontSize: 12, color: colors.primary, fontWeight: '600', marginTop: 2 },
});
