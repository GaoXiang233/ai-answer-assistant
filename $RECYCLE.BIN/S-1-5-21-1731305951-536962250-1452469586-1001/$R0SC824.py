import pandas as pd
import numpy as np
from collections import defaultdict, Counter
from datetime import datetime
import pickle
import os

class CrossBorderRecommendationSystem:
    def __init__(self):
        self.train_data = None
        self.test_data = None
        self.item_attr = None
        self.user_sequences = {}
        self.item_popularity = {}
        self.user_similarity = {}
        
    def load_data(self):
        """加载数据"""
        print("正在加载数据...")
        self.train_data = pd.read_csv('Antai_hackathon_train.csv')
        self.item_attr = pd.read_csv('Antai_hackathon_attr.csv')
        self.test_data = pd.read_csv('dianshang_test.csv')
        
        # 转换时间格式
        self.train_data['create_order_time'] = pd.to_datetime(self.train_data['create_order_time'])
        self.test_data['create_order_time'] = pd.to_datetime(self.test_data['create_order_time'])
        
        print(f"训练数据: {len(self.train_data)} 条记录")
        print(f"测试数据: {len(self.test_data)} 条记录")
        print(f"商品属性: {len(self.item_attr)} 个商品")
    
    def preprocess_data(self):
        """数据预处理"""
        print("正在预处理数据...")
        
        # 构建用户购买序列（按时间排序）
        self.train_data = self.train_data.sort_values(['buyer_admin_id', 'create_order_time'])
        
        # 构建用户序列字典
        self.user_sequences = {}
        for user_id, group in self.train_data.groupby('buyer_admin_id'):
            self.user_sequences[user_id] = list(group['item_id'])
        
        # 计算商品流行度
        self.item_popularity = dict(Counter(self.train_data['item_id']))
        
        # 构建商品-商品共现矩阵
        self.build_cooccurrence_matrix()
    
    def build_cooccurrence_matrix(self):
        """构建商品共现矩阵"""
        print("正在构建商品共现矩阵...")
        self.cooccurrence = defaultdict(lambda: defaultdict(int))
        
        for user_id, items in self.user_sequences.items():
            for i in range(len(items)):
                for j in range(i + 1, len(items)):
                    item1, item2 = items[i], items[j]
                    self.cooccurrence[item1][item2] += 1
                    self.cooccurrence[item2][item1] += 1
    
    def popular_items_recommendation(self, n=30):
        """基于流行度的推荐"""
        popular_items = sorted(self.item_popularity.items(), key=lambda x: x[1], reverse=True)[:n]
        return [item[0] for item in popular_items]
    
    def cooccurrence_recommendation(self, item_id, n=30):
        """基于共现的推荐"""
        if item_id not in self.cooccurrence:
            return self.popular_items_recommendation(n)
        
        similar_items = self.cooccurrence[item_id]
        recommended = sorted(similar_items.items(), key=lambda x: x[1], reverse=True)[:n]
        return [item[0] for item in recommended]
    
    def user_sequence_recommendation(self, user_items, n=30):
        """基于用户序列的推荐"""
        if not user_items:
            return self.popular_items_recommendation(n)
        
        # 获取最后购买的商品
        last_item = user_items[-1]
        
        # 基于共现推荐
        recommendations = self.cooccurrence_recommendation(last_item, n)
        
        # 如果推荐不足，补充热门商品
        if len(recommendations) < n:
            popular = self.popular_items_recommendation(n - len(recommendations))
            recommendations.extend(popular)
        
        return recommendations[:n]
    
    def predict_test_users(self):
        """预测测试用户"""
        print("正在预测测试用户...")
        
        # 获取测试用户ID
        test_users = self.test_data['buyer_admin_id'].unique()
        results = []
        
        for user_id in test_users:
            # 获取该用户在测试集中的购买序列
            user_test_data = self.test_data[self.test_data['buyer_admin_id'] == user_id]
            user_items = list(user_test_data['item_id'])
            
            # 预测下一个商品
            predictions = self.user_sequence_recommendation(user_items, 30)
            
            # 添加到结果
            results.append({
                'buyer_admin_id': user_id,
                'predictions': predictions
            })
        
        return results
    
    def save_predictions(self, results, filename='predictions.csv'):
        """保存预测结果"""
        print("正在保存预测结果...")
        
        with open(filename, 'w', encoding='utf-8') as f:
            f.write('buyer_admin_id,predict 1,predict 2,predict 3,predict 4,predict 5,predict 6,predict 7,predict 8,predict 9,predict 10,'
                   'predict 11,predict 12,predict 13,predict 14,predict 15,predict 16,predict 17,predict 18,predict 19,predict 20,'
                   'predict 21,predict 22,predict 23,predict 24,predict 25,predict 26,predict 27,predict 28,predict 29,predict 30\n')
            
            for result in results:
                predictions = result['predictions']
                if len(predictions) < 30:
                    # 如果预测不足30个，用热门商品补充
                    popular = self.popular_items_recommendation(30 - len(predictions))
                    predictions.extend(popular)
                    predictions = predictions[:30]
                
                pred_str = ','.join(map(str, predictions))
                f.write(f"{result['buyer_admin_id']},{pred_str}\n")
        
        print(f"预测结果已保存到 {filename}")

def main():
    # 创建推荐系统实例
    recommender = CrossBorderRecommendationSystem()
    
    # 加载数据
    recommender.load_data()
    
    # 预处理数据
    recommender.preprocess_data()
    
    # 预测测试用户
    results = recommender.predict_test_users()
    
    # 保存结果
    recommender.save_predictions(results)
    
    print("预测完成！")

if __name__ == "__main__":
    main()