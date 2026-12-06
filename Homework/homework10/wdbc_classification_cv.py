from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
from sklearn import datasets, ensemble, linear_model, model_selection, neighbors, pipeline, preprocessing, svm, tree


if __name__ == '__main__':
    # Load the breast cancer dataset provided by scikit-learn.
    wdbc = datasets.load_breast_cancer()

    # Compare classifiers while searching multiple hyperparameter values.
    searches = {
        'Decision Tree': (
            tree.DecisionTreeClassifier(random_state=42),
            {
                'criterion': ['gini', 'entropy'],
                'max_depth': [None, 3, 5, 8, 12, 16],
                'min_samples_leaf': [1, 2, 4, 8],
                'min_samples_split': [2, 5, 10],
            },
        ),
        'Random Forest': (
            ensemble.RandomForestClassifier(random_state=42, n_jobs=1),
            {
                'n_estimators': [100, 200],
                'max_depth': [None, 10, 20],
                'max_features': ['sqrt', 0.5],
                'min_samples_leaf': [1, 2, 4],
            },
        ),
        'Extra Trees': (
            ensemble.ExtraTreesClassifier(random_state=42, n_jobs=1),
            {
                'n_estimators': [100, 200],
                'max_depth': [None, 10, 20],
                'max_features': ['sqrt', 0.5],
                'min_samples_leaf': [1, 2, 4],
            },
        ),
        'Logistic Regression': (
            pipeline.make_pipeline(
                preprocessing.StandardScaler(),
                linear_model.LogisticRegression(max_iter=5000),
            ),
            {
                'logisticregression__C': [0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100],
                'logisticregression__class_weight': [None, 'balanced'],
            },
        ),
        'Linear SVM': (
            pipeline.make_pipeline(
                preprocessing.StandardScaler(), svm.SVC(kernel='linear')
            ),
            {
                'svc__C': [0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100],
                'svc__class_weight': [None, 'balanced'],
            },
        ),
        'RBF SVM': (
            pipeline.make_pipeline(
                preprocessing.StandardScaler(), svm.SVC(kernel='rbf')
            ),
            {
                'svc__C': [0.1, 1, 3, 10, 30, 100, 300, 1000],
                'svc__gamma': [
                    'scale', 0.001, 0.003, 0.005, 0.01, 0.02, 0.03, 0.05, 0.1
                ],
            },
        ),
        'K-Nearest Neighbors': (
            pipeline.make_pipeline(
                preprocessing.StandardScaler(), neighbors.KNeighborsClassifier()
            ),
            {
                'kneighborsclassifier__n_neighbors': [3, 5, 7, 9, 11, 15, 19, 23, 27],
                'kneighborsclassifier__weights': ['uniform', 'distance'],
                'kneighborsclassifier__p': [1, 2],
            },
        ),
    }

    cv = model_selection.StratifiedKFold(
        n_splits=5, shuffle=True, random_state=42
    )
    results = {}
    best_estimators = {}
    for name, (estimator, param_grid) in searches.items():
        search = model_selection.GridSearchCV(
            estimator,
            param_grid,
            cv=cv,
            scoring='accuracy',
            n_jobs=1,
            return_train_score=True,
        )
        search.fit(wdbc.data, wdbc.target)
        best_index = search.best_index_
        results[name] = {
            'train_mean': search.cv_results_['mean_train_score'][best_index],
            'test_mean': search.best_score_,
            'test_std': search.cv_results_['std_test_score'][best_index],
        }
        best_estimators[name] = search
        print(
            f'* {name}: CV accuracy={search.best_score_:.3f}, '
            f'parameters={search.best_params_}'
        )

    best_name = max(results, key=lambda name: results[name]['test_mean'])
    best_accuracy = results[best_name]['test_mean']
    score = max(10 + 100 * (best_accuracy - 0.9), 0)
    print(f'* Best classifier: {best_name}')
    print(f'* Best parameters: {best_estimators[best_name].best_params_}')
    print(f'* Accuracy @ training data: {results[best_name]["train_mean"]:.3f}')
    print(f'* Accuracy @ test data: {best_accuracy:.3f}')
    print(f'* Your score: {score:.0f}/20')

    ordered_names = sorted(results, key=lambda name: results[name]['test_mean'])
    accuracies = [results[name]['test_mean'] for name in ordered_names]
    deviations = [results[name]['test_std'] for name in ordered_names]
    colors = ['tab:orange' if name == best_name else 'tab:blue' for name in ordered_names]

    fig, ax = plt.subplots(figsize=(9, 5))
    best_params = best_estimators[best_name].best_params_
    display_params = ', '.join(
        f'{key.split("__")[-1]}={value}'
        for key, value in best_params.items()
    )
    fig.suptitle(
        f'Best: {best_name} ({display_params}) | '
        f'5-fold CV accuracy: {best_accuracy:.3f} ({best_accuracy:.1%}) | '
        f'Score: {score:.0f}/20',
        fontsize=10,
    )
    bars = ax.barh(
        ordered_names, accuracies, xerr=deviations, color=colors, capsize=3
    )
    ax.set_xlim(0.85, 1.01)
    ax.set_xlabel('Mean 5-fold cross-validation accuracy')
    ax.set_title('Tuned Classifier Accuracy Comparison')
    ax.grid(axis='x', alpha=0.25)
    for bar, accuracy in zip(bars, accuracies):
        ax.text(
            accuracy - 0.002,
            bar.get_y() + bar.get_height() * 0.75,
            f'{accuracy:.3f}',
            va='center',
            ha='right',
            color='white',
            fontweight='bold',
            fontsize=9,
        )
    fig.tight_layout(rect=(0, 0, 1, 0.93))
    output_path = Path(__file__).with_name('wdbc_classification_cv.png')
    fig.savefig(output_path, dpi=150)
    print(f'* Saved accuracy plot: {output_path.name}')
