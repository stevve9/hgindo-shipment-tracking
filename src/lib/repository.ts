import { readDemoDb, writeDemoDb } from "@/lib/demo-store";
import { nextSequentialId } from "@/lib/id-generator";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AIPrediction,
  Customer,
  EmailLog,
  HGIndoAgent,
  OverseasAgent,
  Shipment,
  TrackingStatusLog,
} from "@/types/database";

/**
 * Lapisan akses data (Repository) terpadu untuk Supabase Postgres dan Mode Demo Lokal.
 * Seluruh query menggunakan nama tabel & kolom persis sesuai ERD (Bagian 5.1).
 */

// ============================================================================
// CUSTOMER (UC-01)
// ============================================================================

export async function listCustomers(): Promise<Customer[]> {
  if (!isSupabaseConfigured()) {
    return [...readDemoDb().Customer].sort((a, b) =>
      a.idCustomer.localeCompare(b.idCustomer)
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("Customer")
    .select("idCustomer, nama, email, nomorTelepon, alamat")
    .order("idCustomer", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Customer[];
}

export async function createCustomer(
  input: Omit<Customer, "idCustomer">
): Promise<Customer> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const idCustomer = nextSequentialId(
      db.Customer.map((c) => c.idCustomer),
      "CUST-",
      3
    );
    const created: Customer = { idCustomer, ...input };
    db.Customer.push(created);
    writeDemoDb(db);
    return created;
  }

  const supabase = await createSupabaseServerClient();
  const { data: rows } = await supabase.from("Customer").select("idCustomer");
  const idCustomer = nextSequentialId(
    (rows ?? []).map((r: { idCustomer: string }) => r.idCustomer),
    "CUST-",
    3
  );

  const created: Customer = { idCustomer, ...input };
  const { data, error } = await supabase
    .from("Customer")
    .insert(created)
    .select("idCustomer, nama, email, nomorTelepon, alamat")
    .single();

  if (error) throw new Error(error.message);
  return data as Customer;
}

export async function updateCustomer(
  idCustomer: string,
  input: Omit<Customer, "idCustomer">
): Promise<Customer | null> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const index = db.Customer.findIndex((c) => c.idCustomer === idCustomer);
    if (index === -1) return null;
    const updated: Customer = { idCustomer, ...input };
    db.Customer[index] = updated;
    writeDemoDb(db);
    return updated;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("Customer")
    .update(input)
    .eq("idCustomer", idCustomer)
    .select("idCustomer, nama, email, nomorTelepon, alamat")
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as Customer | null) ?? null;
}

export async function deleteCustomer(
  idCustomer: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const hasShipment = db.Shipment.some((s) => s.idCustomer === idCustomer);
    if (hasShipment) {
      return {
        ok: false,
        error:
          "Customer tidak dapat dihapus karena masih memiliki data shipment terkait.",
      };
    }
    const before = db.Customer.length;
    db.Customer = db.Customer.filter((c) => c.idCustomer !== idCustomer);
    if (db.Customer.length === before) {
      return { ok: false, error: "Data customer tidak ditemukan." };
    }
    writeDemoDb(db);
    return { ok: true };
  }

  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from("Shipment")
    .select("*", { count: "exact", head: true })
    .eq("idCustomer", idCustomer);

  if ((count ?? 0) > 0) {
    return {
      ok: false,
      error:
        "Customer tidak dapat dihapus karena masih memiliki data shipment terkait.",
    };
  }

  const { error } = await supabase
    .from("Customer")
    .delete()
    .eq("idCustomer", idCustomer);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ============================================================================
// HGINDO AGENT (UC-01)
// ============================================================================

export async function listHGIndoAgents(): Promise<HGIndoAgent[]> {
  if (!isSupabaseConfigured()) {
    return [...readDemoDb().HGIndoAgent].sort((a, b) =>
      a.idAgentHGIndo.localeCompare(b.idAgentHGIndo)
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("HGIndoAgent")
    .select("idAgentHGIndo, namaHGIndo, emailHGIndo, nomorTelepon")
    .order("idAgentHGIndo", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as HGIndoAgent[];
}

export async function createHGIndoAgent(
  input: Omit<HGIndoAgent, "idAgentHGIndo">
): Promise<{ ok: true; data: HGIndoAgent } | { ok: false; error: string }> {
  const emailLower = input.emailHGIndo.trim().toLowerCase();

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    if (
      db.HGIndoAgent.some((a) => a.emailHGIndo.toLowerCase() === emailLower)
    ) {
      return {
        ok: false,
        error: "Email agen HGINDO tersebut sudah terdaftar.",
      };
    }

    const idAgentHGIndo = nextSequentialId(
      db.HGIndoAgent.map((a) => a.idAgentHGIndo),
      "HGA-",
      3
    );
    const created: HGIndoAgent = {
      idAgentHGIndo,
      namaHGIndo: input.namaHGIndo,
      emailHGIndo: emailLower,
      nomorTelepon: input.nomorTelepon,
    };
    db.HGIndoAgent.push(created);
    writeDemoDb(db);
    return { ok: true, data: created };
  }

  const supabase = await createSupabaseServerClient();
  const { data: dup } = await supabase
    .from("HGIndoAgent")
    .select("idAgentHGIndo")
    .ilike("emailHGIndo", emailLower)
    .maybeSingle();

  if (dup) {
    return {
      ok: false,
      error: "Email agen HGINDO tersebut sudah terdaftar.",
    };
  }

  const { data: rows } = await supabase
    .from("HGIndoAgent")
    .select("idAgentHGIndo");
  const idAgentHGIndo = nextSequentialId(
    (rows ?? []).map((r: { idAgentHGIndo: string }) => r.idAgentHGIndo),
    "HGA-",
    3
  );

  const created: HGIndoAgent = {
    idAgentHGIndo,
    namaHGIndo: input.namaHGIndo,
    emailHGIndo: emailLower,
    nomorTelepon: input.nomorTelepon,
  };

  const { data, error } = await supabase
    .from("HGIndoAgent")
    .insert(created)
    .select("idAgentHGIndo, namaHGIndo, emailHGIndo, nomorTelepon")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: data as HGIndoAgent };
}

export async function updateHGIndoAgent(
  idAgentHGIndo: string,
  input: Omit<HGIndoAgent, "idAgentHGIndo">
): Promise<{ ok: true; data: HGIndoAgent } | { ok: false; error: string }> {
  const emailLower = input.emailHGIndo.trim().toLowerCase();

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const index = db.HGIndoAgent.findIndex(
      (a) => a.idAgentHGIndo === idAgentHGIndo
    );
    if (index === -1) {
      return { ok: false, error: "Data agen HGINDO tidak ditemukan." };
    }
    if (
      db.HGIndoAgent.some(
        (a) =>
          a.idAgentHGIndo !== idAgentHGIndo &&
          a.emailHGIndo.toLowerCase() === emailLower
      )
    ) {
      return {
        ok: false,
        error: "Email sudah digunakan oleh agen HGINDO lain.",
      };
    }

    const updated: HGIndoAgent = {
      idAgentHGIndo,
      namaHGIndo: input.namaHGIndo,
      emailHGIndo: emailLower,
      nomorTelepon: input.nomorTelepon,
    };
    db.HGIndoAgent[index] = updated;
    writeDemoDb(db);
    return { ok: true, data: updated };
  }

  const supabase = await createSupabaseServerClient();
  const { data: dup } = await supabase
    .from("HGIndoAgent")
    .select("idAgentHGIndo")
    .ilike("emailHGIndo", emailLower)
    .neq("idAgentHGIndo", idAgentHGIndo)
    .maybeSingle();

  if (dup) {
    return {
      ok: false,
      error: "Email sudah digunakan oleh agen HGINDO lain.",
    };
  }

  const { data, error } = await supabase
    .from("HGIndoAgent")
    .update({
      namaHGIndo: input.namaHGIndo,
      emailHGIndo: emailLower,
      nomorTelepon: input.nomorTelepon,
    })
    .eq("idAgentHGIndo", idAgentHGIndo)
    .select("idAgentHGIndo, namaHGIndo, emailHGIndo, nomorTelepon")
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Data agen HGINDO tidak ditemukan." };
  return { ok: true, data: data as HGIndoAgent };
}

export async function deleteHGIndoAgent(
  idAgentHGIndo: string,
  currentAgentId?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (currentAgentId && idAgentHGIndo === currentAgentId) {
    return {
      ok: false,
      error: "Tidak dapat menghapus data agen yang sedang digunakan untuk login.",
    };
  }

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const hasShipment = db.Shipment.some(
      (s) => s.idAgentHGIndo === idAgentHGIndo
    );
    if (hasShipment) {
      return {
        ok: false,
        error:
          "Agen HGINDO tidak dapat dihapus karena masih tercatat pada data shipment.",
      };
    }
    const before = db.HGIndoAgent.length;
    db.HGIndoAgent = db.HGIndoAgent.filter(
      (a) => a.idAgentHGIndo !== idAgentHGIndo
    );
    if (db.HGIndoAgent.length === before) {
      return { ok: false, error: "Data agen HGINDO tidak ditemukan." };
    }
    writeDemoDb(db);
    return { ok: true };
  }

  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from("Shipment")
    .select("*", { count: "exact", head: true })
    .eq("idAgentHGIndo", idAgentHGIndo);

  if ((count ?? 0) > 0) {
    return {
      ok: false,
      error:
        "Agen HGINDO tidak dapat dihapus karena masih tercatat pada data shipment.",
    };
  }

  const { error } = await supabase
    .from("HGIndoAgent")
    .delete()
    .eq("idAgentHGIndo", idAgentHGIndo);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ============================================================================
// OVERSEAS AGENT (UC-01)
// ============================================================================

export async function listOverseasAgents(): Promise<OverseasAgent[]> {
  if (!isSupabaseConfigured()) {
    return [...readDemoDb().OverseasAgent].sort((a, b) =>
      a.idAgent.localeCompare(b.idAgent)
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("OverseasAgent")
    .select("idAgent, nameAgent, namaPerusahaan, negara, email")
    .order("idAgent", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as OverseasAgent[];
}

export async function createOverseasAgent(
  input: Omit<OverseasAgent, "idAgent">
): Promise<OverseasAgent> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const idAgent = nextSequentialId(
      db.OverseasAgent.map((a) => a.idAgent),
      "OA-",
      3
    );
    const created: OverseasAgent = { idAgent, ...input };
    db.OverseasAgent.push(created);
    writeDemoDb(db);
    return created;
  }

  const supabase = await createSupabaseServerClient();
  const { data: rows } = await supabase.from("OverseasAgent").select("idAgent");
  const idAgent = nextSequentialId(
    (rows ?? []).map((r: { idAgent: string }) => r.idAgent),
    "OA-",
    3
  );

  const created: OverseasAgent = { idAgent, ...input };
  const { data, error } = await supabase
    .from("OverseasAgent")
    .insert(created)
    .select("idAgent, nameAgent, namaPerusahaan, negara, email")
    .single();

  if (error) throw new Error(error.message);
  return data as OverseasAgent;
}

export async function updateOverseasAgent(
  idAgent: string,
  input: Omit<OverseasAgent, "idAgent">
): Promise<OverseasAgent | null> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const index = db.OverseasAgent.findIndex((a) => a.idAgent === idAgent);
    if (index === -1) return null;
    const updated: OverseasAgent = { idAgent, ...input };
    db.OverseasAgent[index] = updated;
    writeDemoDb(db);
    return updated;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("OverseasAgent")
    .update(input)
    .eq("idAgent", idAgent)
    .select("idAgent, nameAgent, namaPerusahaan, negara, email")
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as OverseasAgent | null) ?? null;
}

export async function deleteOverseasAgent(
  idAgent: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    const before = db.OverseasAgent.length;
    db.OverseasAgent = db.OverseasAgent.filter((a) => a.idAgent !== idAgent);
    if (db.OverseasAgent.length === before) {
      return { ok: false, error: "Data agen luar negeri tidak ditemukan." };
    }
    // Sesuai relasi ON DELETE SET NULL pada ERD
    db.Shipment = db.Shipment.map((s) =>
      s.idAgent === idAgent ? { ...s, idAgent: null } : s
    );
    writeDemoDb(db);
    return { ok: true };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("OverseasAgent")
    .delete()
    .eq("idAgent", idAgent);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ============================================================================
// BERANDA SUMMARY (01-beranda.html)
// ============================================================================

export interface DashboardActionRow {
  shipment: Shipment;
  customerName: string;
  remainingFreeTime: number;
  riskCategory: AIPrediction["riskCategory"] | null;
}

export interface DashboardActivityItem {
  id: string;
  title: string;
  subtitle: string;
  timestamp: string;
  isError?: boolean;
}

export interface DashboardSummary {
  activeShipmentCount: number;
  sentPreAlertCount: number;
  highRiskCount: number;
  failedEmailCount: number;
  actionRequired: DashboardActionRow[];
  recentActivities: DashboardActivityItem[];
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  let shipments: Shipment[] = [];
  let customers: Customer[] = [];
  let predictions: AIPrediction[] = [];
  let emailLogs: EmailLog[] = [];
  let statusLogs: TrackingStatusLog[] = [];

  if (!isSupabaseConfigured()) {
    const db = readDemoDb();
    shipments = db.Shipment;
    customers = db.Customer;
    predictions = db.AIPrediction;
    emailLogs = db.EmailLog;
    statusLogs = db.TrackingStatusLog;
  } else {
    const supabase = await createSupabaseServerClient();
    const [sRes, cRes, pRes, eRes, tRes] = await Promise.all([
      supabase.from("Shipment").select("*"),
      supabase.from("Customer").select("idCustomer, nama, email, nomorTelepon, alamat"),
      supabase
        .from("AIPrediction")
        .select("*")
        .order("lastCalculated", { ascending: false }),
      supabase
        .from("EmailLog")
        .select("*")
        .order("sentTimestamp", { ascending: false }),
      supabase
        .from("TrackingStatusLog")
        .select("*")
        .order("tanggalWaktuAktual", { ascending: false }),
    ]);

    shipments = (sRes.data ?? []) as Shipment[];
    customers = (cRes.data ?? []) as Customer[];
    predictions = (pRes.data ?? []) as AIPrediction[];
    emailLogs = (eRes.data ?? []) as EmailLog[];
    statusLogs = (tRes.data ?? []) as TrackingStatusLog[];
  }

  const customerMap = new Map(customers.map((c) => [c.idCustomer, c]));

  // Ambil prediksi terbaru per shipment
  const latestPredMap = new Map<string, AIPrediction>();
  const sortedPreds = [...predictions].sort(
    (a, b) =>
      new Date(b.lastCalculated).getTime() -
      new Date(a.lastCalculated).getTime()
  );
  for (const p of sortedPreds) {
    if (!latestPredMap.has(p.idShipment)) {
      latestPredMap.set(p.idShipment, p);
    }
  }

  let highRiskCount = 0;
  const actionRequired: DashboardActionRow[] = [];

  for (const shipment of shipments) {
    const pred = latestPredMap.get(shipment.idShipment);
    const remaining = pred ? pred.remainingFreeTime : shipment.freeTimeDays;
    const isHigh = pred?.riskCategory === "High";
    if (isHigh) highRiskCount += 1;

    // Sesuai desain 01-beranda.html: tampilkan shipment yang butuh keputusan (sisa free time <= 2 hari atau High risk)
    if (remaining <= 2 || isHigh) {
      actionRequired.push({
        shipment,
        customerName:
          customerMap.get(shipment.idCustomer)?.nama ?? shipment.idCustomer,
        remainingFreeTime: remaining,
        riskCategory: pred?.riskCategory ?? null,
      });
    }
  }

  actionRequired.sort((a, b) => a.remainingFreeTime - b.remainingFreeTime);

  const sentPreAlertCount = emailLogs.filter(
    (e) => e.deliveryStatus === "Terkirim"
  ).length;
  const failedEmailCount = emailLogs.filter(
    (e) => e.deliveryStatus === "Gagal Kirim"
  ).length;

  // Gabungkan aktivitas terbaru dari TrackingStatusLog dan EmailLog
  const statusActivities: DashboardActivityItem[] = statusLogs.map((log) => ({
    id: log.idStatusLog,
    title: `Status ${log.idShipment} diubah ke ${log.tahapanStatus}`,
    subtitle: `${log.updatedBy} · ${log.lokasiAktual}`,
    timestamp: log.tanggalWaktuAktual,
  }));

  const emailActivities: DashboardActivityItem[] = emailLogs.map((log) => ({
    id: log.idEmailLog,
    title:
      log.deliveryStatus === "Terkirim"
        ? `Email terkirim ke ${log.recipientEmail} (${log.idShipment})`
        : `Email gagal terkirim ke ${log.recipientEmail} (${log.idShipment})`,
    subtitle: log.errorMessage ? log.errorMessage : "Berhasil dikirim",
    timestamp: log.sentTimestamp,
    isError: log.deliveryStatus === "Gagal Kirim",
  }));

  const recentActivities = [...statusActivities, ...emailActivities]
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    .slice(0, 5);

  return {
    activeShipmentCount: shipments.length,
    sentPreAlertCount,
    highRiskCount,
    failedEmailCount,
    actionRequired,
    recentActivities,
  };
}
