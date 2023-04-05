import csv
from collections import defaultdict, Counter
import heapq

class FinalRecommender:
    def __init__(self):
        self.item_popularity = Counter()
        self.cooccurrence = defaultdict(Counter)
        self.top_items = []
        
    def process_train_data(self, max_samples=100000):
        """处理训练数据"""
        print("处理训练数据...")
        
        sample_count = 0
        user_sequences = defaultdict(list)
        
        with open('Antai_hackathon_train.csv', 'r', encoding='utf-8') as f:
            reader = csv.reader(f)
            next(reader)
            
            for row in reader:
                if sample_count >= max_samples:
                    break
                    
                try:
                    user_id = int(row[1])
                    item_id = int(row[2])
                    
                    self.item_popularity[item_id] += 1
                    user_sequences[user_id].append(item_id)
                    sample_count += 1
                    
                except (ValueError, IndexError):
                    continue
        
        # 构建共现矩阵
        print("构建商品共现关系...")
        for user_id, items in user_sequences.items():
            if len(items) > 1:
                # 只考虑最近的10个商品
                recent_items = items[-10:]
                for i in range(len(recent_items)):
                    for j in range(i + 1, len(recent_items)):
                        item1, item2 = recent_items[i], recent_items[j]
                        self.cooccurrence[item1][item2] += 1
                        self.cooccurrence[item2][item1] += 1
        
        # 获取最热门的100个商品
        self.top_items = [item for item, count in self.item_popularity.most_common(100)]
        print(f"处理完成: {sample_count} 条记录, {len(self.top_items)} 个热门商品")
    
    def get_recommendations(self, last_item, n=30):
        """生成推荐列表"""
        recommendations = []
        
        # 首先尝试基于共现的推荐
        if last_item in self.cooccurrence:
            cooccur_items = self.cooccurrence[last_item]
            if cooccur_items:
                top_cooccur = heapq.nlargest(n, cooccur_items.items(), key=lambda x: x[1])
                recommendations = [item[0] for item in top_cooccur]
        
        # 如果推荐不足，补充热门商品
        if len(recommendations) < n:
            # 排除已经推荐的商品
            existing_set = set(recommendations)
            additional = [item for item in self.top_items if item not in existing_set]
            recommendations.extend(additional[:n - len(recommendations)])
        
        return recommendations[:n]
    
    def process_test_data(self):
        """处理测试数据"""
        print("处理测试数据...")
        
        results = []
        test_users = defaultdict(list)
        
        with open('dianshang_test.csv', 'r', encoding='utf-8') as f:
            reader = csv.reader(f)
            next(reader)
            
            for row in reader:
                try:
                    user_id = int(row[1])
                    item_id = int(row[2])
                    test_users[user_id].append(item_id)
                except (ValueError, IndexError):
                    continue
        
        # 为每个测试用户生成预测
        total_users = len(test_users)
        for i, (user_id, items) in enumerate(test_users.items()):
            if items:
                last_item = items[-1]
                predictions = self.get_recommendations(last_item, 30)
            else:
                predictions = self.top_items[:30]
            
            results.append((user_id, predictions))
            
            if (i + 1) % 1000 == 0:
                print(f"处理进度: {i+1}/{total_users}")
        
        return results
    
    def save_results(self, results, filename='final_submission.csv'):
        """保存最终提交文件"""
        print("保存预测结果...")
        
        with open(filename, 'w', encoding='utf-8', newline='') as f:
            writer = csv.writer(f)
            
            # 写入标题行
            header = ['buyer_admin_id']
            header.extend([f'predict {i}' for i in range(1, 31)])
            writer.writerow(header)
            
            # 写入数据
            for user_id, predictions in results:
                row = [user_id]
                row.extend(predictions[:30])
                writer.writerow(row)
        
        print(f"结果已保存到: {filename}")
        print(f"共预测 {len(results)} 个用户")

def main():
    print("=== 跨境电商推荐系统 ===")
    print("开始处理...")
    
    recommender = FinalRecommender()
    
    # 处理训练数据（使用10万条样本）
    recommender.process_train_data(100000)
    
    # 处理测试数据并预测
    results = recommender.process_test_data()
    
    # 保存结果
    recommender.save_results(results)
    
    print("=== 处理完成 ===")

if __name__ == "__main__":
    main()