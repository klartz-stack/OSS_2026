import numpy as np
import matplotlib.pyplot as plt
from sklearn import metrics, svm
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from matplotlib.lines import Line2D # For the custom legend

def load_wdbc_data(filename):
    class WDBCData:
        data          = [] # Shape: (569, 30)
        target        = [] # Shape: (569, )
        target_names  = ['malignant', 'benign']
        feature_names = ['mean radius', 'mean texture', 'mean perimeter', 'mean area', 'mean smoothness', 'mean compactness', 'mean concavity', 'mean concave points', 'mean symmetry', 'mean fractal dimension',
                         'radius error', 'texture error', 'perimeter error', 'area error', 'smoothness error', 'compactness error', 'concavity error', 'concave points error', 'symmetry error', 'fractal dimension error',
                         'worst radius', 'worst texture', 'worst perimeter', 'worst area', 'worst smoothness', 'worst compactness', 'worst concavity', 'worst concave points', 'worst symmetry', 'worst fractal dimension']
    wdbc = WDBCData()
    with open(filename) as f:
        for line in f.readlines():
            items = line.split(',')
            # 정답 라벨을 악성(M)=0, 양성(B)=1로 숫자 변환
            wdbc.target.append(0 if items[1] == 'M' else 1)
            # ID를 제외한 30개 특성을 실수형으로 저장합니다.
            wdbc.data.append([float(value) for value in items[2:]])
        # 학습에 사용할 수 있도록 데이터와 라벨을 숫자 배열로 변환
        wdbc.data = np.asarray(wdbc.data, dtype=float)
        wdbc.target = np.asarray(wdbc.target, dtype=int)
    return wdbc

if __name__ == '__main__':
    # Load a dataset
    wdbc = load_wdbc_data('data/wdbc.data')

    # Train a model
    # 특성별 값의 크기를 표준화한 뒤 SVC로 분류
    model = make_pipeline(StandardScaler(), svm.SVC())
    model.fit(wdbc.data, wdbc.target)

    # Test the model
    predict = model.predict(wdbc.data)
    accuracy = metrics.balanced_accuracy_score(wdbc.target, predict)

    # 실제 라벨과 예측 라벨을 비교한 혼동 행렬을 그리고 파일로 저장
    matrix_display = metrics.ConfusionMatrixDisplay.from_predictions(
        wdbc.target,
        predict,
        display_labels=wdbc.target_names,
        cmap='Blues',
    )
    matrix_display.ax_.set_title(f'Confusion Matrix (Balanced Accuracy: {accuracy:.3f})')
    matrix_display.figure_.tight_layout()
    matrix_display.figure_.savefig('wdbc_classification_matrix.png', dpi=150)

    # Visualize testing results
    cmap = np.array([(1, 0, 0), (0, 1, 0)])
    clabel = [Line2D([0], [0], marker='o', lw=0, label=wdbc.target_names[i], color=cmap[i]) for i in range(len(cmap))]
    for (x, y) in [(0, 1)]: # Not mandatory, but try [(i, i+1) for i in range(0, 30, 2)]
        plt.figure()
        plt.title(f'My Classifier (Balanced Accuracy: {accuracy:.3f})')
        # 점 색은 실제 정답, 테두리 색은 모델의 예측 결과 표시
        plt.scatter(wdbc.data[:,x], wdbc.data[:,y], c=cmap[wdbc.target], edgecolors=cmap[predict])
        plt.xlabel(wdbc.feature_names[x])
        plt.ylabel(wdbc.feature_names[y])
        plt.legend(handles=clabel, framealpha=0.5)
        # 과제 제출용 산점도 이미지를 저장
        plt.savefig('wdbc_classification_scatter.png', dpi=150, bbox_inches='tight')
    plt.show()