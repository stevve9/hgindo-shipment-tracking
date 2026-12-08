import Link from "next/link";
import {
  formatLongIndonesianDate,
  formatShortDateTime,
  formatShortRoute,
  getShipmentStatusTagClass,
} from "@/lib/format";
import { getDashboardSummary } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function BerandaPage() {
  const summary = await getDashboardSummary();
  const todayLabel = formatLongIndonesianDate(new Date());

  return (
    <div>
      <div className="top">
        <div>
          <h1>Beranda</h1>
          <p className="sub">Ringkasan shipment aktif per {todayLabel}.</p>
        </div>
        <div className="row">
          <Link className="btn p" href="/booking/baru">
            Buat booking
          </Link>
        </div>
      </div>

      <div className="meta">
        <div>
          <b>{summary.activeShipmentCount}</b>
          <span>Shipment aktif</span>
        </div>
        <div>
          <b>{summary.sentPreAlertCount}</b>
          <span>Pre-alert terkirim</span>
        </div>
        <div>
          <b className="er">{summary.highRiskCount}</b>
          <span>Risiko demurrage tinggi</span>
        </div>
        <div>
          <b className="wr">{summary.failedEmailCount}</b>
          <span>Email gagal terkirim</span>
        </div>
      </div>

      <h2>Perlu tindakan hari ini</h2>
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th>ID Shipment</th>
              <th>Customer</th>
              <th>Moda</th>
              <th>Rute</th>
              <th>Status</th>
              <th>Free time sisa</th>
            </tr>
          </thead>
          <tbody>
            {summary.actionRequired.length === 0 ? (
              <tr>
                <td colSpan={6} className="mu">
                  Belum ada shipment berisiko tinggi atau mendekati batas free
                  time (&le; 2 hari).
                </td>
              </tr>
            ) : (
              summary.actionRequired.map((row) => (
                <tr key={row.shipment.idShipment}>
                  <td>
                    <Link
                      className="mono"
                      href={`/booking/${row.shipment.idShipment}`}
                    >
                      {row.shipment.idShipment}
                    </Link>
                  </td>
                  <td>{row.customerName}</td>
                  <td>{row.shipment.moda}</td>
                  <td>
                    {formatShortRoute(
                      row.shipment.portOfLoading,
                      row.shipment.portOfDischarge
                    )}
                  </td>
                  <td>
                    <span
                      className={getShipmentStatusTagClass(
                        row.shipment.statusTerakhir
                      )}
                    >
                      {row.shipment.statusTerakhir}
                    </span>
                  </td>
                  <td>
                    <b className={row.remainingFreeTime <= 1 ? "er" : "wr"}>
                      {row.remainingFreeTime} hari
                    </b>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <h2>Aktivitas terakhir</h2>
      {summary.recentActivities.length === 0 ? (
        <p className="mu">Belum ada aktivitas tercatat.</p>
      ) : (
        <ul className="tl">
          {summary.recentActivities.map((item) => (
            <li key={item.id} className={item.isError ? "c" : "d"}>
              <span className={item.isError ? "er" : undefined}>
                {item.title}
              </span>
              <small>
                {item.subtitle} · {formatShortDateTime(item.timestamp)}
              </small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
