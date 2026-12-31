/**
 * 緊急対応が割り込んだことの知らせ
 */
import React from 'react';
import { WarningBox } from '../../../styles';

interface EmergencyNoticeProps {
  /** 今の負債 */
  debt: number;
  /** 外したときに増える負債 */
  missDebt: number;
}

export const EmergencyNotice: React.FC<EmergencyNoticeProps> = ({ debt, missDebt }) => (
  <WarningBox role="status" style={{ marginTop: 0, marginBottom: 12 }}>
    🚨 {debt > 0 ? '残していた負債が、障害になって返ってきた！' : '予定外の障害が発生！'}
    {' '}外すと負債が +{missDebt}pt
  </WarningBox>
);
