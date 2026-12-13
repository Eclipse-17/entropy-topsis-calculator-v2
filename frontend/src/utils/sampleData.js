/**
 * Dataset CONTOH untuk mengisi formulir lewat tombol "Muat Dataset Contoh".
 * Ini hanya data masukan; hasil perhitungan selalu berasal dari backend, bukan dari file ini.
 */
export const SAMPLE_DATASET = {
  datasetName: 'Evaluasi Infrastruktur Server Cloud',
  alternatives: ['A1: Node Alpha', 'A2: Node Beta', 'A3: Node Gamma', 'A4: Node Delta'],
  criteria: [
    { name: 'C1: Throughput (Gbps)', type: 'benefit' },
    { name: 'C2: Latensi (ms)', type: 'cost' },
    { name: 'C3: Uptime (%)', type: 'benefit' },
    { name: 'C4: Biaya/Bln ($)', type: 'cost' },
  ],
  values: [
    ['12.5', '18', '99.90', '420'],
    ['18.0', '32', '99.95', '580'],
    ['16.4', '12', '99.99', '460'],
    ['10.2', '25', '99.50', '350'],
  ],
};
