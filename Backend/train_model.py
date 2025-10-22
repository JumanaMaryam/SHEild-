import os
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score
import joblib
import xgboost as xgb

# 1. dataset

base_dir = r"C:\Users\uma56\OneDrive\Desktop\sheild\Backend" 
file_path = os.path.join(base_dir, "datasets", "dataset2_svp.csv")
file_path = os.path.normpath(file_path)

print(f" Loading dataset from: {file_path}")
data = pd.read_csv(file_path)
print(f"Shape: {data.shape}")

# 2. Map 
severity_map = {
    1: 'Low Risk',
    2: 'Moderate Risk',
    3: 'Medium Risk',
    4: 'High Risk',
    5: 'Severe Risk'
}
data['severity_level'] = data['severity'].map(severity_map)

# 3. high-severity

def upsample_high_severity(df):
    weights = {
        'Low Risk': 1,
        'Moderate Risk': 1,
        'Medium Risk': 1,
        'High Risk': 2,    
        'Severe Risk': 3   
    }
    dfs = []
    for sev, w in weights.items():
        subset = df[df['severity_level'] == sev]
        dfs.append(subset.sample(n=len(subset)*w, replace=True, random_state=42))
    return pd.concat(dfs).sample(frac=1, random_state=42)

data_balanced = upsample_high_severity(data)
print(" New severity distribution:\n", data_balanced['severity_level'].value_counts())

# 4. Prepare features

X = data_balanced.drop(['id', 'severity', 'severity_level'], axis=1)
y = data_balanced['severity'] - 1  # 1–5 → 0–4

numeric_cols = ['latitude', 'longitude', 'population_density',
                'nearby_police_stations', 'hour', 'month']
categorical_cols = ['area', 'crime_type', 'nearby_facilities',
                    'day_night', 'weather', 'day_of_week']

preprocessor = ColumnTransformer([
    ('num', StandardScaler(), numeric_cols),
    ('cat', OneHotEncoder(handle_unknown='ignore'), categorical_cols)
])

# 5. Model pipeline

class_weights = {0:1, 1:1, 2:1, 3:2, 4:3}

pipeline = Pipeline([
    ('preprocessor', preprocessor),
    ('classifier', xgb.XGBClassifier(
        objective='multi:softmax',
        num_class=5,
        eval_metric='mlogloss',
        use_label_encoder=False
    ))
])
# 6. Train-test split

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

# Sample weight
sample_weights = y_train.map(class_weights)

# 7. Train model
print(" Training XGBoost model (high-severity focused)...")
pipeline.fit(X_train, y_train, classifier__sample_weight=sample_weights)

# 8. evaluate

y_pred = pipeline.predict(X_test)
acc = accuracy_score(y_test, y_pred)

print(f"\n Test Accuracy: {acc:.4f}") 
print("Classification Report:\n", classification_report(y_test, y_pred))
print("Confusion Matrix:\n", confusion_matrix(y_test, y_pred))

# 9. Save model

model_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "crime_severity_xgb_high_sev.pkl")
joblib.dump(pipeline, model_path)
print(f"\n Model saved to: {model_path}") 