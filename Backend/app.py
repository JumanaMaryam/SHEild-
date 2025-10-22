from flask import Flask, request, jsonify
import joblib
import osmnx as ox
import networkx as nx
import pandas as pd
from flask_cors import CORS
import traceback

app = Flask(__name__)
CORS(app)

model = joblib.load("models/crime_severity_xgb_high_sev.pkl")

FEATURE_COLS = [
    'latitude', 'longitude', 'area', 'crime_type', 'nearby_facilities',
    'day_night', 'weather', 'population_density', 'nearby_police_stations',
    'hour', 'day_of_week', 'month'
]

print("Expected feature names:", model.named_steps['preprocessor'].get_feature_names_out())

def risk_label_from_pred(pred):
    p = int(pred)
    if p <= 1:
        return "low"
    elif p == 2:
        return "medium"
    else:
        return "high"

def predict_severity(lat, lon):
    features = {
        "latitude": lat,
        "longitude": lon,
        "area": "Srivilliputhur",
        "crime_type": "Theft",
        "nearby_facilities": "None",
        "day_night": "Day",
        "weather": "Sunny",
        "population_density": 3000,
        "nearby_police_stations": 1,
        "hour": 12,
        "day_of_week": "Mon",
        "month": 8
    }
    x_df = pd.DataFrame([features], columns=FEATURE_COLS)
    pred = model.predict(x_df)[0]
    return float(pred)

@app.route("/analyze_risk", methods=["POST"])
def analyze_risk():
    try:
        data = request.get_json(force=True)
        route_points = data.get("route", [])  

        if not route_points or len(route_points) < 2:
            return jsonify({"error": "route must contain at least 2 points"}), 400

        columns = FEATURE_COLS
        rows = []
        for (lat, lon) in route_points:
            rows.append({
                "latitude": float(lat),
                "longitude": float(lon),
                "area": "Srivilliputhur",
                "crime_type": "other",
                "nearby_facilities": "None",
                "day_night": "Day",
                "weather": "Clear",
                "population_density": 3000,
                "nearby_police_stations": 1,
                "hour": 12,
                "day_of_week": "Mon",
                "month": 1
            })

        df = pd.DataFrame(rows, columns=columns)
        preds = model.predict(df)

        results = []
        for i in range(len(route_points) - 1):
            p1 = route_points[i]
            p2 = route_points[i + 1]
            seg_score = max(int(preds[i]), int(preds[i + 1]))
            seg_label = risk_label_from_pred(seg_score)
            results.append({
                "segment": [[float(p1[0]), float(p1[1])], [float(p2[0]), float(p2[1])]],
                "risk": seg_label,
                "score": int(seg_score)
            })

        return jsonify(results)

    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route("/route_google_style", methods=["POST"])
def route_google_style():
    data = request.json
    start = data.get("start")        # [lat, lon]
    destination = data.get("destination")  # [lat, lon]

    if not start or not destination:
        return jsonify({"error": "Start and destination required"}), 400

    try:
        north = max(start[0], destination[0]) + 0.03
        south = min(start[0], destination[0]) - 0.03
        east = max(start[1], destination[1]) + 0.03
        west = min(start[1], destination[1]) - 0.03

        G = ox.graph_from_bbox(north, south, east, west, network_type="drive")

        for u, v, k, edge_data in G.edges(keys=True, data=True):
            length = edge_data.get("length", 1.0)
            lat = (G.nodes[u]["y"] + G.nodes[v]["y"]) / 2
            lon = (G.nodes[u]["x"] + G.nodes[v]["x"]) / 2
            severity = predict_severity(lat, lon)  # 0=low … 4=high
            edge_data["safety_weight"] = length * (1 + severity / 4)
            edge_data["risk_level"] = severity 

        orig = ox.distance.nearest_nodes(G, start[1], start[0])
        dest = ox.distance.nearest_nodes(G, destination[1], destination[0])

        route = nx.shortest_path(G, orig, dest, weight="safety_weight")

        segments = []
        for i in range(len(route) - 1):
            u = route[i]
            v = route[i + 1]
            edge_data = G.get_edge_data(u, v)[0] 
            lat1, lon1 = G.nodes[u]["y"], G.nodes[u]["x"]
            lat2, lon2 = G.nodes[v]["y"], G.nodes[v]["x"]

            s = int(edge_data.get("risk_level", 0))
            if s <= 1:
                color = "green"
            elif s == 2:
                color = "yellow"
            else:
                color = "red"

            segments.append({
                "segment": [[lat1, lon1], [lat2, lon2]],
                "risk": color,
                "score": s
            })

        return jsonify({"segments": segments})

    except nx.NetworkXNoPath:
        return jsonify({"error": "No path found"}), 400
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(debug=True)
