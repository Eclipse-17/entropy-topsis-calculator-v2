import Icon from '../components/Icon';
import MathText from '../components/MathText';
import { panel } from '../utils/styles';

const DETAILS = 'p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container-high/50 border border-light-outline-variant dark:border-dark-outline-variant';
const SUMMARY = 'font-label text-label-lg cursor-pointer text-light-on-surface dark:text-dark-on-surface';
const BODY = 'mt-2 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant';
const FORMULA = 'p-3 rounded-DEFAULT bg-light-surface-container dark:bg-dark-surface-container-lowest font-mono text-body-sm text-center overflow-x-auto';
const MUTED = 'font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant';

export default function Guide() {
  return (
    <main className="flex-1 p-gutter-lg max-w-5xl w-full mx-auto flex flex-col gap-gutter-lg">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Panduan &amp; Metodologi Matematis</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
          Memahami bagaimana metode pembobotan objektif Shannon Entropy berintegrasi dengan metode perankingan TOPSIS.
        </p>
      </div>

      {/* Method Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
        <article className={`p-gutter-lg rounded-xl ${panel} flex flex-col gap-3`}>
          <div className="flex items-center gap-2 text-cyan-accent">
            <Icon name="functions" className="text-title-lg" />
            <h2 className="font-title text-title-lg">Apa itu Metode Entropy?</h2>
          </div>
          <p className={MUTED}>
            <MathText>
              Diadaptasi dari teori informasi Claude Shannon, metode Entropy mengukur tingkat keragaman (dispersi) nilai suatu kriteria di seluruh alternatif. Semakin besar variasi nilai pada sebuah kriteria, semakin kecil entropinya ($E_j$), sehingga bobot objektifnya ($W_j$) semakin tinggi.
            </MathText>
          </p>
          <div className={FORMULA}>
            <MathText>{'$$E_j = -\\frac{1}{\\ln(m)} \\sum_{i=1}^{m} P_{ij}\\ln(P_{ij})$$'}</MathText>
          </div>
        </article>
        <article className={`p-gutter-lg rounded-xl ${panel} flex flex-col gap-3`}>
          <div className="flex items-center gap-2 text-violet-accent">
            <Icon name="hub" className="text-title-lg" />
            <h2 className="font-title text-title-lg">Apa itu Metode TOPSIS?</h2>
          </div>
          <p className={MUTED}>
            <em>Technique for Order of Preference by Similarity to Ideal Solution</em>{' '}
            <MathText>
              memilih alternatif terbaik yang memiliki jarak Euclidean terpendek menuju Solusi Ideal Positif ($A^+$) dan jarak terjauh dari Solusi Ideal Negatif ($A^-$).
            </MathText>
          </p>
          <div className={FORMULA}>
            <MathText>{'$$V_i = \\frac{D_i^-}{D_i^+ + D_i^-}, \\quad 0 \\le V_i \\le 1$$'}</MathText>
          </div>
        </article>
      </section>

      {/* How They Work Together & Step-by-step */}
      <section className={`p-gutter-lg rounded-xl ${panel} flex flex-col gap-gutter-md`}>
        <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">Cara Menggunakan Kalkulator</h2>
        <div className="flex flex-col gap-3">
          <details open className={DETAILS}>
            <summary className={SUMMARY}>1. Susun Matriks Keputusan di Halaman Input Data</summary>
            <p className={BODY}>
              Tambahkan alternatif dan kriteria sesuai kebutuhan. Pilih tipe <strong>Benefit</strong> untuk kriteria yang ingin dimaksimalkan (mis. throughput, kualitas) atau <strong>Cost</strong> untuk kriteria yang ingin diminimalkan (mis. biaya, latensi). Nilai numerik tidak boleh negatif (boleh 0), dan setiap kriteria harus memiliki minimal satu nilai lebih dari 0. Jumlah alternatif minimal 2. Data juga dapat diimpor dari berkas CSV atau Excel.
            </p>
          </details>
          <details className={DETAILS}>
            <summary className={SUMMARY}>2. Inspeksi Bobot Objektif di Halaman Entropy</summary>
            <p className={BODY}>
              <MathText>{'Tinjau matriks proporsi ($P_{ij}$), matriks logaritma, nilai entropi ($E_j$), derajat dispersi ($D_j$), dan bobot akhir ($W_j$) yang jumlah totalnya selalu sama dengan 1.0000.'}</MathText>
            </p>
          </details>
          <details className={DETAILS}>
            <summary className={SUMMARY}>3. Evaluasi Jarak Ideal di Halaman TOPSIS &amp; Results</summary>
            <p className={BODY}>
              <MathText>{'Bobot $W_j$ otomatis diteruskan ke matriks terbobot TOPSIS ($Y_{ij}$) untuk mencari solusi ideal $A^+/A^-$, jarak Euclidean $D^+/D^-$, hingga menghasilkan peringkat akhir di halaman Results.'}</MathText>
            </p>
          </details>
          <details className={DETAILS}>
            <summary className={SUMMARY}>4. Ekspor Hasil ke PDF atau Excel</summary>
            <p className={BODY}>
              Di halaman Results, unduh laporan PDF atau berkas Excel yang memuat seluruh tahapan perhitungan (matriks proporsi, entropi, bobot, normalisasi, solusi ideal, jarak) beserta peringkat akhir.
            </p>
          </details>
          <details className={DETAILS}>
            <summary className={SUMMARY}>Catatan Metodologis</summary>
            <p className={BODY}>
              Metode Entropy memakai nilai matriks apa adanya tanpa transformasi Cost/Benefit; jenis kriteria hanya memengaruhi penentuan solusi ideal pada TOPSIS. Kriteria yang bernilai sama pada semua alternatif memiliki entropi 1 sehingga berbobot 0. Jika seluruh kriteria seragam, bobot tidak dapat dinormalisasi dan perhitungan ditolak dengan pesan kesalahan.
            </p>
          </details>
        </div>
      </section>
    </main>
  );
}
