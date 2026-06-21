const StressCard = ({ data = {} }) => {
  const {
    emotion = "Loading...",
    confidence = 0,
    status = "Unknown",
    timeIn = "--:--",
    session = "0 min",
  } = data;

  return (
    <div style={styles.card}>
      <h2>Current Status</h2>

      <p>
        <b>Emotion:</b> {emotion}
      </p>
      <p>
        <b>Confidence:</b> {confidence}%
      </p>

      <p
        style={{
          color: status === "Stressed" ? "red" : "green",
          fontWeight: "bold",
        }}
      >
        Status: {status}
      </p>

      <p>
        <b>Time In:</b> {timeIn}
      </p>
      <p>
        <b>Session:</b> {session}
      </p>
    </div>
  );
};

const styles = {
  card: {
    background: "white",
    padding: 20,
    borderRadius: 10,
    boxShadow: "0 0 10px rgba(0,0,0,0.1)",
    width: "300px",
    margin: "auto",
    textAlign: "left",
  },
};

export default StressCard;
