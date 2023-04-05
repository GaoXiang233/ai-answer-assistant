import csv

def fix_csv_format():
    """修复CSV文件格式"""
    input_file = 'final_submission.csv'
    output_file = 'username.csv'  # 竞赛要求的文件名
    
    with open(input_file, 'r', encoding='utf-8') as infile, \
         open(output_file, 'w', encoding='utf-8', newline='') as outfile:
        
        reader = csv.reader(infile)
        writer = csv.writer(outfile)
        
        # 读取并修复每一行
        for row in reader:
            if len(row) == 1:
                # 如果只有一列，说明分隔符有问题
                # 假设第一列是用户ID，后面是30个预测值
                parts = row[0].split(',')
                if len(parts) >= 31:
                    # 正确的格式：用户ID + 30个预测值
                    fixed_row = parts[:31]  # 取前31个元素
                    writer.writerow(fixed_row)
                else:
                    # 如果格式仍然不对，尝试其他方式修复
                    print(f"警告: 行格式异常: {row[0][:50]}...")
            else:
                # 如果已经有正确的列数，直接写入
                writer.writerow(row)
    
    print(f"文件已修复并保存为: {output_file}")

def check_final_file():
    """检查最终文件"""
    with open('username.csv', 'r', encoding='utf-8') as f:
        reader = csv.reader(f)
        header = next(reader)
        print(f"标题行: {header}")
        
        # 检查前几行数据
        for i, row in enumerate(reader):
            if i < 3:
                print(f"第{i+1}行: {row[:5]}...")  # 显示前5个元素
            if i >= 2:
                break

if __name__ == "__main__":
    fix_csv_format()
    check_final_file()