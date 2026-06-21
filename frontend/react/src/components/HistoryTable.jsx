const HistoryTable = ({ data = [] }) => {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={styles.table}>
        <thead>
          <tr>
            <th style={styles.headerCell}>Emotion</th>
            <th style={styles.headerCell}>Confidence</th>
            <th style={styles.headerCell}>Status</th>
            <th style={styles.headerCell}>Time</th>
            <th style={styles.headerCell}>Session</th>
          </tr>
        </thead>

        <tbody>
          {data.map((item, index) => (
            <tr key={item.id || index}>
              <td style={styles.cell}>{item.emotion}</td>
              <td style={styles.cell}>{item.confidence}%</td>
              <td
                style={{
                  ...styles.cell,
                  color: item.status === "Stressed" ? "#c0392b" : "#1f7a4d",
                  fontWeight: "bold",
                }}
              >
                {item.status}
              </td>
              <td style={styles.cell}>{item.timeIn}</td>
              <td style={styles.cell}>{item.session}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const styles = {
  table: {
    width: "100%",
    marginTop: 10,
    borderCollapse: "collapse",
    background: "white",
  },
  headerCell: {
    textAlign: "left",
    padding: "12px 10px",
    background: "#f5f7ff",
    color: "#11214d",
  },
  cell: {
    padding: "12px 10px",
    borderBottom: "1px solid #eef2ff",
  },
};

export default HistoryTable;
