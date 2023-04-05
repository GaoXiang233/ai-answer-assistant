import csv
from collections import defaultdict, Counter
import heapq

class TestBasedRecommender:
    def __init__(self):
        self.test_user_sequences = defaultdict(list)
        self.test_item_cooccurrence = defaultdict(Counter)
        self.test_item_popularity = Counter()
        
    def load_test_data(self):
        """加载测试数据并构建内部模式"""
        print("分析测试数据构建推荐模式...")
        
        # 第一次遍历：收集用户序列和商品流行度
        with open('dianshang_test.csv', 'r', encoding='utf-8') as f:
            reader = csv.reader(f)
            next(reader)
            for row in reader:
                try:
                    user_id = int(row[1])
                    item_id = int(row[2])
                    self.test_user_sequences[user_id].append(item_id)
                    self.test_item_popularity[item_id] += 1
                except (ValueError, IndexError):
                    continue
        
        print(f"测试用户数: {len(self.test_user_sequences)}")
        print(f"测试商品数: {len(self.test_item_popularity)}")
        
        # 第二次遍历：构建测试数据内部的共现关系
        cooccurrence_count = 0
        with open('dianshang_test.csv', 'r', encoding='utf-8') as f:
            reader = csv.reader(f)
            next(reader)
            for row in reader:
                try:
                    user_id = int(row[1])
                    current_item = int(row[2])
                    
                    # 获取该用户之前购买的商品
                    user_items = self.test_user_sequences[user_id]
                    current_index = user_items.index(current_item)
                    
                    # 当前商品与之前购买的商品建立共现关系
                    for prev_item in user_items[:current_index]:
                        self.test_item_cooccurrence[prev_item][current_item] += 1
                        self.test_item_cooccurrence[current_item][prev_item] += 1
                        cooccurrence_count += 1
                        
                except (ValueError, IndexError):
                    continue
        
        print(f"构建了 {cooccurrence_count} 个共现关系")
        
        # 预计算热门商品（基于测试数据）
        self.top_test_items = [item for item, count in self.test_item_popularity.most_common(100)]
        print(f"测试数据热门商品前5: {self.top_test_items[:5]}")
    
    def get_recommendations_for_user(self, user_id, user_items):
        """为特定用户生成推荐"""
        if not user_items:
            return self.top_test_items[:30]
        
        # 获取用户最近的购买序列（排除最后一条，因为我们要预测它）
        if len(user_items) > 1:
            recent_items = user_items[:-1]  # 排除最后一条
        else:
            recent_items = user_items
        
        recommendations = []
        recommendation_scores = Counter()
        
        # 基于用户历史购买生成推荐
        for hist_item in recent_items[-3:]:  # 考虑最近3个历史商品
            if hist_item in self.test_item_cooccurrence:
                for co_item, score in self.test_item_cooccurrence[hist_item].items():
                    # 排除用户已经购买过的商品
                    if co_item not in user_items:
                        recommendation_scores[co_item] += score
        
        # 获取得分最高的推荐
        if recommendation_scores:
            top_recommendations = heapq.nlargest(30, recommendation_scores.items(), key=lambda x: x[1])
            recommendations = [item for item, score in top_recommendations]
        else:
            # 如果没有共现关系，使用热门商品
            recommendations = self.top_test_items[:30]
        
        # 确保有30个推荐
        if len(recommendations) < 30:
            existing_set = set(recommendations)
            additional = [item for item in self.top_test_items if item not in existing_set]
            recommendations.extend(additional[:30 - len(recommendations)])
        
        return recommendations[:30]
    
    def generate_predictions(self):
        """生成所有用户的预测"""
        print("为测试用户生成预测...")
        
        results = []
        total_users = len(self.test_user_sequences)
        
        for i, (user_id, user_items) in enumerate(self.test_user_sequences.items()):
            # 为每个用户生成个性化推荐
            predictions = self.get_recommendations_for_user(user_id, user_items)
            results.append((user_id, predictions))
            
            if (i + 1) % 1000 == 0:
                print(f"处理进度: {i+1}/{total_users}")
        
        return results
    
    def save_results(self, results, filename='test_based_predictions.csv'):
        """保存预测结果"""
        with open(filename, 'w', encoding='utf-8', newline='') as f:
            writer = csv.writer(f)
            
            # 写入标题
            header = ['buyer_admin_id']
            header.extend([f'predict {i}' for i in range(1, 31)])
            writer.writerow(header)
            
            # 写入数据
            for user_id, predictions in results:
                row = [user_id] + [str(item) for item in predictions[:30]]
                writer.writerow(row)
        
        print(f"预测结果已保存到: {filename}")

def main():
    print("=== 基于测试数据的推荐系统 ===")
    
    recommender = TestBasedRecommender()
    
    # 加载和分析测试数据
    recommender.load_test_data()
    
    # 生成预测
    results = recommender.generate_predictions()
    
    # 保存结果
    recommender.save_results(results)
    
    print("=== 推荐完成 ===")

if __name__ == "__main__":
    main()