from flask import Flask, render_template, jsonify, request
import heapq
import time
import math

app = Flask(__name__)

# Coordinates for Davao City nodes
nodes = {
    "MAHAYAG_EVAC": (7.2276, 125.6243),
    "LOS_AMIGOS_EVAC": (7.1391, 125.4778),
    "BUHANGIN_GYM": (7.1094, 125.6157),
    "MANDUG_GYM": (7.1653, 125.5764),
    "SAN_RAFAEL_GYM": (7.0973, 125.6373),
    "SIR_PHASE2_GYM": (7.0512, 125.5947),
    "BANKEROHAN_GYM": (7.0700, 125.5990),
    "WAAN_GYM": (7.1291, 125.5789),
    "UYANGUREN_COURT": (7.0719, 125.6222),
    "EL_RIO_GYM": (7.1018, 125.6014),
    "MAA_ELEM": (7.0895, 125.5800),
    "DUMALAG_ELEM": (7.0362, 125.5760),
    "MAGALLANES_ELEM": (7.0639, 125.6074),
    "BOLTON_ELEM": (7.0633, 125.6079),
    "UM_MATINA_GYM": (7.0657, 125.5953),
    "LASANG_HALL": (7.2706, 125.6648),
    "BROKENSHIRE_GYM": (7.0736, 125.5958),
    "DOMINGA_HALL": (7.2385, 125.4832),

    # BYPASS POINTS
    "NORTH_BYPASS": (7.1015, 125.5780),
    "WEST_BYPASS": (7.0850, 125.5650),
    "SOUTH_BYPASS": (7.0500, 125.5750),
    "EAST_BYPASS": (7.0750, 125.6150),
    "CENTRAL_HUB": (7.0800, 125.5950),
}

graph = {
    "MAHAYAG_EVAC": {"BUHANGIN_GYM": 5, "MANDUG_GYM": 8, "LASANG_HALL": 10},
    "LOS_AMIGOS_EVAC": {"DOMINGA_HALL": 4},
    "BUHANGIN_GYM": {"MAHAYAG_EVAC": 5, "SAN_RAFAEL_GYM": 3, "EL_RIO_GYM": 2},
    "MANDUG_GYM": {"MAHAYAG_EVAC": 8, "NORTH_BYPASS": 5, "WAAN_GYM": 4},
    "SAN_RAFAEL_GYM": {"BUHANGIN_GYM": 3, "EL_RIO_GYM": 2, "UYANGUREN_COURT": 2, "EAST_BYPASS": 2.0},
    "SIR_PHASE2_GYM": {"MAGALLANES_ELEM": 2, "UM_MATINA_GYM": 1, "BROKENSHIRE_GYM": 1},
    "BANKEROHAN_GYM": {"MAGALLANES_ELEM": 1, "UM_MATINA_GYM": 2, "EAST_BYPASS": 1.5, "CENTRAL_HUB": 0.8},
    "WAAN_GYM": {"MANDUG_GYM": 4},
    "UYANGUREN_COURT": {"SAN_RAFAEL_GYM": 2},
    "EL_RIO_GYM": {"BUHANGIN_GYM": 2, "SAN_RAFAEL_GYM": 2},
    "MAA_ELEM": {"UM_MATINA_GYM": 3, "DUMALAG_ELEM": 2, "NORTH_BYPASS": 1.2, "CENTRAL_HUB": 2.5, "WEST_BYPASS": 2.0},
    "DUMALAG_ELEM": {"MAA_ELEM": 2, "SOUTH_BYPASS": 1.5},
    "MAGALLANES_ELEM": {"SIR_PHASE2_GYM": 2, "BANKEROHAN_GYM": 1, "BOLTON_ELEM": 1},
    "BOLTON_ELEM": {"MAGALLANES_ELEM": 1, "UM_MATINA_GYM": 1},
    "UM_MATINA_GYM": {"SIR_PHASE2_GYM": 1, "BANKEROHAN_GYM": 2, "BOLTON_ELEM": 1, "MAA_ELEM": 3, "SOUTH_BYPASS": 2.0},
    "LASANG_HALL": {"MAHAYAG_EVAC": 10},
    "BROKENSHIRE_GYM": {"SIR_PHASE2_GYM": 1},
    "DOMINGA_HALL": {"LOS_AMIGOS_EVAC": 4},
    "NORTH_BYPASS": {"MAA_ELEM": 1.2, "MANDUG_GYM": 5.0, "WEST_BYPASS": 2.5},
    "WEST_BYPASS": {"NORTH_BYPASS": 2.5, "SOUTH_BYPASS": 4.0, "MAA_ELEM": 2.0},
    "SOUTH_BYPASS": {"WEST_BYPASS": 4.0, "DUMALAG_ELEM": 1.5, "UM_MATINA_GYM": 2.0},
    "EAST_BYPASS": {"BANKEROHAN_GYM": 1.5, "SAN_RAFAEL_GYM": 2.0, "CENTRAL_HUB": 1.0},
    "CENTRAL_HUB": {"EAST_BYPASS": 1.0, "BANKEROHAN_GYM": 0.8, "MAA_ELEM": 2.5}
}

def heuristic(a, b):
    lat1, lon1 = nodes[a]
    lat2, lon2 = nodes[b]
    return math.sqrt((lat1 - lat2)**2 + (lon1 - lon2)**2)

def dijkstra(start, end, graph):
    start_time = time.perf_counter()
    queue = [(0, start, [])]
    visited = {}
    exploration_order = []

    while queue:
        (cost, node, path) = heapq.heappop(queue)

        if node in visited and visited[node] <= cost: continue
        visited[node] = cost
        exploration_order.append(node)
        path = path + [node]

        if node == end:
            comp_time = round((time.perf_counter() - start_time) * 1000, 4)
            return {"path": path, "distance": cost, "comp_time": comp_time, "visited_nodes": exploration_order}
        
        for neighbor, weight in graph.get(node, {}).items():
            heapq.heappush(queue, (cost + weight, neighbor, path))
    return None

def astar(start, end, graph):
    start_time = time.perf_counter()
    queue = [(heuristic(start, end), 0, start, [])]
    visited = {}
    exploration_order = []

    while queue:
        (f, g, node, path) = heapq.heappop(queue)

        if node in visited and visited[node] <= g: continue
        visited[node] = g
        exploration_order.append(node)
        current_path = path + [node]

        if node == end:
            comp_time = round((time.perf_counter() - start_time) * 1000, 4)
            return {"path": current_path, "distance": g, "comp_time": comp_time, "visited_nodes": exploration_order}
        
        for neighbor, weight in graph.get(node, {}).items():
            new_g = g + weight
            new_f = new_g + heuristic(neighbor, end)
            heapq.heappush(queue, (new_f, new_g, neighbor, current_path))
    return None

def is_edge_blocked(node1_name, node2_name, hazard_center, radius):
    """Checks if the line segment between two nodes intersects the hazard circle."""
    p1 = nodes[node1_name]
    p2 = nodes[node2_name]
    
    dx = p2[0] - p1[0]
    dy = p2[1] - p1[1]
    d2 = dx**2 + dy**2
    
    if d2 == 0: 
        return math.sqrt((p1[0]-hazard_center[0])**2 + (p1[1]-hazard_center[1])**2) < radius

    t = ((hazard_center[0] - p1[0]) * dx + (hazard_center[1] - p1[1]) * dy) / d2
    t = max(0, min(1, t)) 
    
    closest_x = p1[0] + t * dx
    closest_y = p1[1] + t * dy
    
    dist = math.sqrt((closest_x - hazard_center[0])**2 + (closest_y - hazard_center[1])**2)
    return dist < radius

def is_path_blocked(lat1, lng1, lat2, lng2, hazard_center, radius):
    """Checks if a custom line segment (like click-to-node) is blocked."""
    p1 = (lat1, lng1)
    p2 = (lat2, lng2)
    dx = p2[0] - p1[0]
    dy = p2[1] - p1[1]
    d2 = dx**2 + dy**2
    if d2 == 0: return math.sqrt((p1[0]-hazard_center[0])**2 + (p1[1]-hazard_center[1])**2) < radius
    t = max(0, min(1, ((hazard_center[0] - p1[0]) * dx + (hazard_center[1] - p1[1]) * dy) / d2))
    dist = math.sqrt((p1[0] + t * dx - hazard_center[0])**2 + (p1[1] + t * dy - hazard_center[1])**2)
    return dist < radius

@app.route("/route")
def get_route():
    try:
        start_lat = float(request.args.get("lat"))
        start_lng = float(request.args.get("lng"))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid coordinates"}), 400

    scenario = request.args.get("scenario", "none")
    current_graph = {node: neighbors.copy() for node, neighbors in graph.items()}
    hazards = {"davao_river": (7.067, 125.603), "matina_flash": (7.061, 125.594), "ma_a_landslide": (7.085, 125.585)}
    hazard_radius = 0.004
    
    # NEW: Check if the user's clicked location is inside the hazard
    if scenario in hazards:
        h_center = hazards[scenario]
        dist_to_hazard = math.sqrt((start_lat - h_center[0])**2 + (start_lng - h_center[1])**2)
        if dist_to_hazard < hazard_radius:
            return jsonify({"error": "You clicked inside a hazard zone! Please move to a safer starting point."}), 403

        # Existing logic to block edges
        for u in list(current_graph.keys()):
            for v in list(current_graph[u].keys()):
                if is_edge_blocked(u, v, h_center, hazard_radius):
                    current_graph[u][v] = float('inf')

    # NEW: Filter out nodes that are inside the hazard circle
    def is_node_safe(node_name):
        if scenario not in hazards: return True
        h_center = hazards[scenario]
        n_lat, n_lng = nodes[node_name]
        dist = math.sqrt((n_lat - h_center[0])**2 + (n_lng - h_center[1])**2)
        return dist >= hazard_radius

    safe_nodes = [n for n in nodes.keys() if is_node_safe(n)]
    
    if not safe_nodes:
        return jsonify({"error": "No safe access points available in this scenario."}), 404

    # Find the nearest START node from only the SAFE nodes
    start_node = min(safe_nodes, key=lambda n: (nodes[n][0]-start_lat)**2 + (nodes[n][1]-start_lng)**2)
    
    evac_centers = ["MAHAYAG_EVAC", "LOS_AMIGOS_EVAC", "BUHANGIN_GYM", "MANDUG_GYM", "SAN_RAFAEL_GYM", "SIR_PHASE2_GYM", "BANKEROHAN_GYM", "WAAN_GYM", "UYANGUREN_COURT", "EL_RIO_GYM", "MAA_ELEM", "DUMALAG_ELEM", "MAGALLANES_ELEM", "BOLTON_ELEM", "UM_MATINA_GYM", "LASANG_HALL", "BROKENSHIRE_GYM", "DOMINGA_HALL"]
    
    # NEW: Find the nearest evacuation center that is also currently SAFE
    safe_evacs = [e for e in evac_centers if is_node_safe(e)]
    if not safe_evacs:
        return jsonify({"error": "All nearby evacuation centers are currently in hazard zones."}), 404
        
    target_evac = min(safe_evacs, key=lambda n: (nodes[n][0]-start_lat)**2 + (nodes[n][1]-start_lng)**2)
    
    d_res = dijkstra(start_node, target_evac, current_graph)
    a_res = astar(start_node, target_evac, current_graph)

    if not d_res or d_res["distance"] >= 100000:
        return jsonify({"error": "No safe path found. This area is isolated by hazards."}), 404

    return jsonify({
        "dijkstra": d_res, "astar": a_res,
        "d_geometry": [[start_lat, start_lng]] + [nodes[n] for n in d_res["path"]],
        "a_geometry": [[start_lat, start_lng]] + [nodes[n] for n in a_res["path"]]
    })

@app.route("/")
def index():
    return render_template("index.html")

if __name__ == "__main__":
    app.run(debug=True)