<?php

include "db_config.php";

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-cache, no-store, must-revalidate");

$postjson = json_decode(file_get_contents('php://input'), true);

if (!$postjson || !isset($postjson['aksi'])) {
    echo json_encode(['error' => 'No action specified']);
    exit();
}

$aksi = $postjson['aksi'];

switch ($aksi) {

    // ============================================
    // LOGIN — return guru info + kelas
    // ============================================
    case "login":
        $username = $postjson['username'];
        $password = md5($postjson['password']);

        $query = $conn->prepare("
            SELECT u.id, u.username, u.nama_lengkap, u.id_kelas, k.nama_kelas
            FROM users u
            LEFT JOIN kelas k ON u.id_kelas = k.id_kelas
            WHERE u.username = ? AND u.password = ?
        ");
        $query->execute([$username, $password]);
        $data = $query->fetch();

        if ($data) {
            echo json_encode([
                'success' => true,
                'id_user' => (int) $data['id'],
                'username' => $data['username'],
                'nama_lengkap' => $data['nama_lengkap'],
                'id_kelas' => (int) $data['id_kelas'],
                'nama_kelas' => $data['nama_kelas']
            ]);
        } else {
            echo json_encode(['success' => false]);
        }
        break;

    // ============================================
    // DASHBOARD — statistik kelas guru
    // ============================================
    case "dashboard":
        $id_kelas = $postjson['id_kelas'];
        $today = isset($postjson['tanggal']) ? $postjson['tanggal'] : date('Y-m-d');

        // Total siswa di kelas ini
        $q1 = $conn->prepare("SELECT COUNT(*) as total FROM siswa WHERE id_kelas = ?");
        $q1->execute([$id_kelas]);
        $total_siswa = (int) $q1->fetch()['total'];

        // Hadir hari ini
        $q2 = $conn->prepare("
            SELECT COUNT(*) as total FROM presensi p
            JOIN siswa s ON p.nisn = s.nisn
            WHERE s.id_kelas = ? AND p.tanggal = ? AND p.status = 'Hadir'
        ");
        $q2->execute([$id_kelas, $today]);
        $hadir = (int) $q2->fetch()['total'];

        // Izin
        $q3 = $conn->prepare("
            SELECT COUNT(*) as total FROM presensi p
            JOIN siswa s ON p.nisn = s.nisn
            WHERE s.id_kelas = ? AND p.tanggal = ? AND p.status = 'Izin'
        ");
        $q3->execute([$id_kelas, $today]);
        $izin = (int) $q3->fetch()['total'];

        // Sakit
        $q4 = $conn->prepare("
            SELECT COUNT(*) as total FROM presensi p
            JOIN siswa s ON p.nisn = s.nisn
            WHERE s.id_kelas = ? AND p.tanggal = ? AND p.status = 'Sakit'
        ");
        $q4->execute([$id_kelas, $today]);
        $sakit = (int) $q4->fetch()['total'];

        // Alpha
        $q5 = $conn->prepare("
            SELECT COUNT(*) as total FROM presensi p
            JOIN siswa s ON p.nisn = s.nisn
            WHERE s.id_kelas = ? AND p.tanggal = ? AND p.status = 'Alpha'
        ");
        $q5->execute([$id_kelas, $today]);
        $alpha = (int) $q5->fetch()['total'];

        // Sudah diabsen hari ini?
        $total_absen = $hadir + $izin + $sakit + $alpha;
        $sudah_absen = $total_absen > 0;
        $belum_absen = $total_siswa - $total_absen;

        // Status per siswa hari ini
        $q6 = $conn->prepare("
            SELECT s.nisn, s.nama, s.jenis_kelamin,
                   COALESCE(p.status, 'Belum') as status
            FROM siswa s
            LEFT JOIN presensi p ON s.nisn = p.nisn AND p.tanggal = ?
            WHERE s.id_kelas = ?
            ORDER BY s.nama
        ");
        $q6->execute([$today, $id_kelas]);
        $siswa_status = $q6->fetchAll();

        echo json_encode([
            'success' => true,
            'total_siswa' => $total_siswa,
            'hadir' => $hadir,
            'izin' => $izin,
            'sakit' => $sakit,
            'alpha' => $alpha,
            'belum_absen' => $belum_absen,
            'sudah_absen' => $sudah_absen,
            'siswa_status' => $siswa_status
        ]);
        break;

    // ============================================
    // LOAD SISWA — per kelas guru + status tanggal
    // ============================================
    case "load_siswa":
        $id_kelas = $postjson['id_kelas'];
        $tanggal = isset($postjson['tanggal']) ? $postjson['tanggal'] : date('Y-m-d');

        $query = $conn->prepare("
            SELECT s.nisn, s.nama, s.jenis_kelamin,
                   COALESCE(p.status, 'Hadir') as status
            FROM siswa s
            LEFT JOIN presensi p ON s.nisn = p.nisn AND p.tanggal = ?
            WHERE s.id_kelas = ?
            ORDER BY s.nama
        ");
        $query->execute([$tanggal, $id_kelas]);
        $data = $query->fetchAll();

        // Check if already saved for this date
        $checkQ = $conn->prepare("
            SELECT COUNT(*) as total FROM presensi p
            JOIN siswa s ON p.nisn = s.nisn
            WHERE s.id_kelas = ? AND p.tanggal = ?
        ");
        $checkQ->execute([$id_kelas, $tanggal]);
        $already_saved = (int) $checkQ->fetch()['total'] > 0;

        echo json_encode([
            'siswa' => $data,
            'already_saved' => $already_saved
        ]);
        break;

    // ============================================
    // BATCH SIMPAN PRESENSI — semua siswa sekaligus
    // ============================================
    case "batch_presensi":
        $tanggal = $postjson['tanggal'];
        $id_user = $postjson['id_user'];
        $data_presensi = $postjson['data']; // array of {nisn, status}

        try {
            $conn->beginTransaction();

            foreach ($data_presensi as $item) {
                $nisn = $item['nisn'];
                $status = $item['status'];

                // Upsert: delete then insert
                $del = $conn->prepare("DELETE FROM presensi WHERE nisn = ? AND tanggal = ?");
                $del->execute([$nisn, $tanggal]);

                $ins = $conn->prepare("
                    INSERT INTO presensi (nisn, tanggal, status, id_user)
                    VALUES (?, ?, ?, ?)
                ");
                $ins->execute([$nisn, $tanggal, $status, $id_user]);
            }

            $conn->commit();
            echo json_encode(['success' => true, 'count' => count($data_presensi)]);
        } catch (PDOException $e) {
            $conn->rollBack();
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // ============================================
    // REKAP BULANAN — per siswa per bulan
    // ============================================
    case "rekap":
        $id_kelas = $postjson['id_kelas'];
        $bulan = $postjson['bulan']; // format: 2026-06
        $start_date = $bulan . '-01';
        $end_date = date('Y-m-t', strtotime($start_date));

        // Hitung hari kerja (Senin-Jumat) dalam bulan
        $today = date('Y-m-d');
        $hari_kerja = 0;
        $current = new DateTime($start_date);
        $end = new DateTime(min($end_date, $today));
        while ($current <= $end) {
            $day = $current->format('N'); // 1=Mon, 7=Sun
            if ($day <= 5) $hari_kerja++;
            $current->modify('+1 day');
        }

        // Per siswa
        $query = $conn->prepare("
            SELECT s.nisn, s.nama, s.jenis_kelamin,
                SUM(CASE WHEN p.status = 'Hadir' THEN 1 ELSE 0 END) as hadir,
                SUM(CASE WHEN p.status = 'Izin' THEN 1 ELSE 0 END) as izin,
                SUM(CASE WHEN p.status = 'Sakit' THEN 1 ELSE 0 END) as sakit,
                SUM(CASE WHEN p.status = 'Alpha' THEN 1 ELSE 0 END) as alpha
            FROM siswa s
            LEFT JOIN presensi p ON s.nisn = p.nisn
                AND p.tanggal >= ? AND p.tanggal <= ?
            WHERE s.id_kelas = ?
            GROUP BY s.nisn, s.nama, s.jenis_kelamin
            ORDER BY s.nama
        ");
        $query->execute([$start_date, $end_date, $id_kelas]);
        $data = $query->fetchAll();

        // Convert counts to int
        foreach ($data as &$row) {
            $row['hadir'] = (int) $row['hadir'];
            $row['izin'] = (int) $row['izin'];
            $row['sakit'] = (int) $row['sakit'];
            $row['alpha'] = (int) $row['alpha'];
            $total = $row['hadir'] + $row['izin'] + $row['sakit'] + $row['alpha'];
            $row['total_absen'] = $total;
            $row['persen_hadir'] = $total > 0 ? round(($row['hadir'] / $total) * 100) : 0;
        }

        // Totals
        $total_hadir = array_sum(array_column($data, 'hadir'));
        $total_izin = array_sum(array_column($data, 'izin'));
        $total_sakit = array_sum(array_column($data, 'sakit'));
        $total_alpha = array_sum(array_column($data, 'alpha'));
        $grand_total = $total_hadir + $total_izin + $total_sakit + $total_alpha;

        echo json_encode([
            'success' => true,
            'hari_kerja' => $hari_kerja,
            'siswa' => $data,
            'ringkasan' => [
                'hadir' => $total_hadir,
                'izin' => $total_izin,
                'sakit' => $total_sakit,
                'alpha' => $total_alpha,
                'total' => $grand_total,
                'persen_hadir' => $grand_total > 0 ? round(($total_hadir / $grand_total) * 100) : 0
            ]
        ]);
        break;

    // ============================================
    // PROFIL GURU — info + daftar siswa
    // ============================================
    case "profil":
        $id_user = $postjson['id_user'];

        $query = $conn->prepare("
            SELECT u.id, u.username, u.nama_lengkap, u.id_kelas, k.nama_kelas
            FROM users u
            LEFT JOIN kelas k ON u.id_kelas = k.id_kelas
            WHERE u.id = ?
        ");
        $query->execute([$id_user]);
        $guru = $query->fetch();

        // Daftar siswa
        $q2 = $conn->prepare("
            SELECT nisn, nama, jenis_kelamin, alamat
            FROM siswa
            WHERE id_kelas = ?
            ORDER BY nama
        ");
        $q2->execute([$guru['id_kelas']]);
        $siswa = $q2->fetchAll();

        echo json_encode([
            'success' => true,
            'guru' => $guru,
            'siswa' => $siswa,
            'jumlah_siswa' => count($siswa)
        ]);
        break;

    // ============================================
    // VERIFY PASSWORD — untuk fitur unlock edit
    // ============================================
    case "verify_password":
        $id_user = isset($postjson['id_user']) ? $postjson['id_user'] : 0;
        $username = isset($postjson['username']) ? $postjson['username'] : '';
        $password = md5($postjson['password']);

        $query = $conn->prepare("
            SELECT id FROM users
            WHERE (id = ? OR username = ?) AND password = ?
        ");
        $query->execute([$id_user, $username, $password]);
        $data = $query->fetch();

        if ($data) {
            echo json_encode(['success' => true]);
        } else {
            echo json_encode(['success' => false]);
        }
        break;

    // ============================================
    // TAMBAH SISWA — tambah murid baru ke kelas
    // ============================================
    case "tambah_siswa":
        $nisn = $postjson['nisn'];
        $nama = $postjson['nama'];
        $jenis_kelamin = $postjson['jenis_kelamin'];
        $alamat = isset($postjson['alamat']) ? $postjson['alamat'] : '';
        $id_kelas = $postjson['id_kelas'];

        // Cek apakah NISN sudah ada
        $check = $conn->prepare("SELECT nisn FROM siswa WHERE nisn = ?");
        $check->execute([$nisn]);
        if ($check->fetch()) {
            echo json_encode(['success' => false, 'message' => 'NISN sudah terdaftar dalam sistem.']);
            break;
        }

        try {
            $query = $conn->prepare("
                INSERT INTO siswa (nisn, id_kelas, nama, jenis_kelamin, alamat)
                VALUES (?, ?, ?, ?, ?)
            ");
            $query->execute([$nisn, $id_kelas, $nama, $jenis_kelamin, $alamat]);
            echo json_encode(['success' => true]);
        } catch (PDOException $e) {
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
        break;

    // ============================================
    // DEFAULT
    // ============================================
    default:
        echo json_encode(['error' => 'Unknown action: ' . $aksi]);
        break;
}

?>