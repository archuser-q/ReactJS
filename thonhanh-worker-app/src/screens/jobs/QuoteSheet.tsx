/**
 * Báo giá phát sinh: chỉ 2 ô (nội dung, số tiền).  [B]
 * Chỉ mở được khi đã đến nơi, trước khi bắt đầu sửa (máy chủ trả can_quote).
 * Khách đồng ý trên app khách thì số tiền mới cộng vào đơn.
 */
import { useState } from 'react';
import { Button } from '../../components/Button';
import { TextField } from '../../components/Form';
import { Sheet } from '../../components/Overlay';
import { formatVnd, money } from '../../utils/format';

/** Khớp giới hạn của backend (controllers/worker/job.controller.js createQuote) */
const DESC_MIN = 3;
const DESC_MAX = 500;
const AMOUNT_MIN = 1000;
const AMOUNT_MAX = 50_000_000;

export function QuoteSheet({
  visible,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  onClose: () => void;
  /** Trả về true nếu gửi thành công */
  onSubmit: (desc: string, amount: number) => Promise<boolean>;
}) {
  const [desc, setDesc] = useState('');
  const [raw, setRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const amount = parseInt(raw.replace(/\D/g, '') || '0', 10);
  const descErr = desc.trim().length < DESC_MIN ? 'Nhập nội dung phát sinh' : null;
  const amountErr = amount < AMOUNT_MIN ? `Tối thiểu ${money(AMOUNT_MIN)}` : amount > AMOUNT_MAX ? `Tối đa ${money(AMOUNT_MAX)}` : null;

  const submit = async () => {
    setTried(true);
    if (descErr || amountErr) return;
    setBusy(true);
    try {
      if (await onSubmit(desc.trim(), amount)) {
        setDesc('');
        setRaw('');
        setTried(false);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Báo giá phát sinh">
      <TextField
        label="Nội dung"
        value={desc}
        onChangeText={setDesc}
        placeholder="VD: Thay aptomat 2 cực 40A"
        multiline
        maxLength={DESC_MAX}
        error={tried ? descErr : null}
      />
      <TextField
        label="Số tiền"
        value={amount ? formatVnd(amount) : ''}
        onChangeText={setRaw}
        keyboardType="number-pad"
        placeholder="0"
        suffix="đ"
        style={{ fontVariant: ['tabular-nums'], fontWeight: '700' }}
        error={tried ? amountErr : null}
      />
      <Button title="Gửi báo giá" onPress={submit} loading={busy} size="lg" />
    </Sheet>
  );
}
