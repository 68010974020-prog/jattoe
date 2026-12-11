<?php
/*
 * JATTOE visit statistics: shared helpers.
 * Data is kept in api/data/ as small daily files. Each file is a .php file that starts with
 * "<?php exit; ?>" so it can never be downloaded through the web server, only read here.
 * No IP addresses or personal data are stored: a visitor is counted with a one-way hash
 * that changes every day.
 */
if (!defined('JATTOE_API')) { http_response_code(404); exit; }

const DATA_DIR = __DIR__ . '/data';
const GUARD = "<?php exit; ?>\n";
const MAX_KEYS = 400; // most distinct entries kept per list per day (stops junk from filling the disk)

function data_dir(): string {
    if (!is_dir(DATA_DIR)) {
        @mkdir(DATA_DIR, 0755, true);
        @file_put_contents(DATA_DIR . '/.htaccess', "Require all denied\nDeny from all\n");
        @file_put_contents(DATA_DIR . '/index.php', GUARD);
    }
    return DATA_DIR;
}

function read_store(string $name, $default) {
    $f = data_dir() . "/$name.php";
    if (!is_file($f)) return $default;
    $raw = @file_get_contents($f);
    if ($raw === false) return $default;
    $json = json_decode(substr($raw, strlen(GUARD)), true);
    return is_array($json) ? $json : $default;
}

function write_store(string $name, $value): void {
    @file_put_contents(data_dir() . "/$name.php", GUARD . json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
}

/** Runs $fn while holding a lock, so two visits at once don't overwrite each other. */
function with_lock(callable $fn) {
    $h = fopen(data_dir() . '/.lock', 'c');
    if ($h) flock($h, LOCK_EX);
    try { return $fn(); } finally { if ($h) { flock($h, LOCK_UN); fclose($h); } }
}

function secret_salt(): string {
    $s = read_store('salt', null);
    if (!is_array($s) || empty($s['v'])) { $s = ['v' => bin2hex(random_bytes(16))]; write_store('salt', $s); }
    return $s['v'];
}

function client_ip(): string {
    return $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['HTTP_X_REAL_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '';
}

function today(): string {
    $tz = new DateTimeZone('Asia/Bangkok');
    return (new DateTime('now', $tz))->format('Y-m-d');
}

function bump(array &$map, string $key, int $by = 1): void {
    if ($key === '') return;
    if (!isset($map[$key]) && count($map) >= MAX_KEYS) $key = '(อื่น ๆ)';
    $map[$key] = ($map[$key] ?? 0) + $by;
}

function clean(string $s, int $max): string {
    $s = preg_replace('/[\x00-\x1F\x7F]/u', '', $s) ?? '';
    return mb_substr(trim($s), 0, $max);
}

function json_out($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
