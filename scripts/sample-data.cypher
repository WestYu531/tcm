// 中医药 Neo4j 示例数据
// 在 Neo4j Browser 中执行此脚本以创建示例图谱

// 清空现有数据（谨慎使用！）
// MATCH (n) DETACH DELETE n;

// 创建中药
CREATE (mahuang:Medicine {name: "麻黄"})
CREATE (guizhi:Medicine {name: "桂枝"})
CREATE (gancao:Medicine {name: "甘草"})
CREATE (huangqi:Medicine {name: "黄芪"})
CREATE (jinyinhua:Medicine {name: "金银花"})
CREATE (lianqiao:Medicine {name: "连翘"})

// 创建药性
CREATE (wen:Nature {name: "温"})
CREATE (ping:Nature {name: "平"})
CREATE (han:Nature {name: "寒"})

// 创建药味
CREATE (xin:Flavor {name: "辛"})
CREATE (gan:Flavor {name: "甘"})
CREATE (ku:Flavor {name: "苦"})

// 创建归经
CREATE (fei:Meridian {name: "肺经"})
CREATE (pi:Meridian {name: "脾经"})
CREATE (xin_meridian:Meridian {name: "心经"})

// 创建功效
CREATE (fahansanhan:Efficacy {name: "发汗散寒"})
CREATE (xuanfeipingchuan:Efficacy {name: "宣肺平喘"})
CREATE (wenjing:Efficacy {name: "温通经脉"})
CREATE (buzhong:Efficacy {name: "补中益气"})
CREATE (qingre:Efficacy {name: "清热解毒"})
CREATE (tuodu:Efficacy {name: "托毒生肌"})

// 麻黄：辛、微苦，温；归肺经；发汗散寒、宣肺平喘
CREATE (mahuang)-[:具有药性]->(wen)
CREATE (mahuang)-[:包含药味]->(xin)
CREATE (mahuang)-[:包含药味]->(ku)
CREATE (mahuang)-[:归经于]->(fei)
CREATE (mahuang)-[:具有功效]->(fahansanhan)
CREATE (mahuang)-[:具有功效]->(xuanfeipingchuan)

// 桂枝：辛、甘，温；归肺经、心经；发汗解肌、温通经脉
CREATE (guizhi)-[:具有药性]->(wen)
CREATE (guizhi)-[:包含药味]->(xin)
CREATE (guizhi)-[:包含药味]->(gan)
CREATE (guizhi)-[:归经于]->(fei)
CREATE (guizhi)-[:归经于]->(xin_meridian)
CREATE (guizhi)-[:具有功效]->(fahansanhan)
CREATE (guizhi)-[:具有功效]->(wenjing)

// 甘草：甘，平；归脾经、肺经；补中益气
CREATE (gancao)-[:具有药性]->(ping)
CREATE (gancao)-[:包含药味]->(gan)
CREATE (gancao)-[:归经于]->(pi)
CREATE (gancao)-[:归经于]->(fei)
CREATE (gancao)-[:具有功效]->(buzhong)

// 黄芪：甘，温；归脾经、肺经；补中益气、托毒生肌
CREATE (huangqi)-[:具有药性]->(wen)
CREATE (huangqi)-[:包含药味]->(gan)
CREATE (huangqi)-[:归经于]->(pi)
CREATE (huangqi)-[:归经于]->(fei)
CREATE (huangqi)-[:具有功效]->(buzhong)
CREATE (huangqi)-[:具有功效]->(tuodu)

// 金银花：甘，寒；归肺经；清热解毒
CREATE (jinyinhua)-[:具有药性]->(han)
CREATE (jinyinhua)-[:包含药味]->(gan)
CREATE (jinyinhua)-[:归经于]->(fei)
CREATE (jinyinhua)-[:具有功效]->(qingre)

// 连翘：苦，寒；归肺经、心经；清热解毒
CREATE (lianqiao)-[:具有药性]->(han)
CREATE (lianqiao)-[:包含药味]->(ku)
CREATE (lianqiao)-[:归经于]->(fei)
CREATE (lianqiao)-[:归经于]->(xin_meridian)
CREATE (lianqiao)-[:具有功效]->(qingre)

// 验证数据
MATCH (n) RETURN labels(n) as labels, count(n) as count ORDER BY labels;
MATCH ()-[r]->() RETURN type(r) as relationship, count(r) as count ORDER BY relationship;

