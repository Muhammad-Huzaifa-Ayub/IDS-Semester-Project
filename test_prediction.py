from GameScope.scripts.train_model import (
    load_saved_model,
    predict_global_sales,
)

# Load the saved Random Forest pipeline
model = load_saved_model()

# Provide the five required game attributes
game = {
    "Platform": "PS4",
    "Genre": "Action",
    "Year_of_Release": 2015,
    "Publisher": "Sony Computer Entertainment",
    "Developer": "Example Studio",
}

# Generate the sales estimate
estimated_sales = predict_global_sales(model, game)

print(
    f"Estimated global sales: "
    f"{estimated_sales:.4f} million"
)