function logmsg(msg) {
    common.getLogger("**********material_interface.js**********").info(msg);
}
/**
 * MDM物料下发接口
 * MDM系统主动发送物料数据到TMS，TMS根据物料数据进行物料维护。
 *
 **/
actions.material_distribution = function($, namespace, request, response){
    // 解析请求体中的物料数据
    var jsonData = request.body.selectedRows[0].body;
    var rows = JSON.parse(jsonData);
    var message;
    var code;
    logmsg("-----------rows---------"+ common.toJson(rows))
    logmsg("-----------rows---------"+ common.toJson(rows.operatorType))
    try{
        // 遍历物料数据
            // 创建物料映射对象
            var product_map  = common.hashMap();
            // 填充物料数据
        if (rows.operatorData_cn.M_Level1_ID!='MR' && rows.operatorData_cn.M_Level1!='非BOM类物料' ){
            product_map.put('data_source',"MDM");//数据来源
            product_map.put('refer_id',rows.operatorData_cn.M_ItemID);//外部系统CODE
            product_map.put('code',rows.operatorData_cn.M_ItemCode);//代码
            product_map.put('name',common.isNullOrEmpty(rows.operatorData_cn.M_ExternalChineseName) ? rows.operatorData_cn.M_ItemCode :rows.operatorData_cn.M_ExternalChineseName);//名称
            product_map.put('is_active',"Y");//是否生效
            product_map.put('type',"物料");//类型
            product_map.put('category1',rows.operatorData_cn.M_Level1);//一级分类
            product_map.put('category2',rows.operatorData_cn.M_Level2);//二级分类'
            product_map.put('category3',rows.operatorData_cn.M_Level3);//三级分类
            product_map.put('category4',rows.operatorData_cn.M_Level4);//四级分类
            product_map.put('description',rows.operatorData_cn.M_ItemCategoryDesc);//
            product_map.put('m_item_category_desc',rows.operatorData_cn.M_ItemCategoryDesc);//
            product_map.put('m_external_japanese_name',rows.operatorData_cn.M_ExternalJapaneseName);//
            product_map.put('m_external_english_name',rows.operatorData_cn.M_ExternalEnglishName);//
            product_map.put('m_external_chinese_name',rows.operatorData_cn.M_ExternalChineseName);//
            product_map.put('m_uom',rows.operatorData_cn.M_UOM);//
            product_map.put('m_item_status',rows.operatorData_cn.M_ItemStatus);//
            product_map.put('m_item_template',rows.operatorData_cn.M_ItemTemplate);//
            product_map.put('m_whether_purchase',rows.operatorData_cn.M_WhetherPurchase);//
            product_map.put('m_is_request_inspection',rows.operatorData_cn.M_IsRequestInspection);//
            product_map.put('m_whether_enable_the_avl',rows.operatorData_cn.M_WhetherEnabletheAVL);//
            product_map.put('m_whether_enable_lot_control',rows.operatorData_cn.M_WhetherEnableLotControl);//
            product_map.put('m_exp_date',rows.operatorData_cn.M_Exp_Date);//
            product_map.put('m_makeor_buy',rows.operatorData_cn.M_MakeorBuy);//
            product_map.put('m_cost_category',rows.operatorData_cn.M_CostCategory);//
            product_map.put('seg1',rows.operatorData_cn.Seg1);//
            product_map.put('seg2',rows.operatorData_cn.Seg2);//
            product_map.put('seg3',rows.operatorData_cn.Seg3);//
            product_map.put('seg4',rows.operatorData_cn.Seg4);//
            product_map.put('seg5',rows.operatorData_cn.Seg5);//
            product_map.put('seg_num',common.isNullOrEmpty(rows.operatorData_cn.SegNum) ? null :rows.operatorData_cn.SegNum);//
            // 根据操作类型进行新增或修改操作
            if(rows.operatorType=='ADD' || rows.operatorType=='UPDATE') {

                // 查询物料代码是否存在
                var product_code = $.queryService.select("md_product").eq("code", rows.operatorData_cn.M_ItemCode).find();
                if (product_code == null) {
                    // 新增物料
                    $.queryService.insert("md_product", product_map);
                    message = "新增成功";
                    code = "200";
                } else {
                    // 修改物料
                    $.queryService.createUpdate("md_product").set(product_map).eq("code", rows.operatorData_cn.M_ItemCode).update();
                    message = "修改成功";
                    code = "200";
                }
            }
        }else{
            code="200";
            message="操作成功";
        }
            // 设置响应信息
            response.code = code;
            response.message = message;
    }catch (e) {
        // 异常处理
        response.code ="400";
        response.message = e;
    }


    // 插入接口日志
    common.insertInterfaceLogCommon ($,"tm_mdm_interface_log","material_distribution","MDM物料下发",jsonData,response,"MDM")

}

/**PBI产品族接口
 * TMS定时任务获取产品族数据，并保存到TMS。
 **/
tasks.get_product_family = function($){
    logmsg("==================product_family==========开始======")
    var product_family_json = common.hashMap();
    var interface_log_map = common.hashMap();
    //调用PBI接口获取产品族数据
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'product_family',product_family_json);
    //日志输出获取的数据
    logmsg("the product_family is " + returnToken);
    var json = JSON.parse(returnToken);
    var datas = json.data.result;
    logmsg("the datas is----- " + common.toJson(datas));
    //初始化插入和更新产品列表
    var insert_product_list = common.arrayList();
    var update_product_list = common.arrayList();
    //如果接口调用成功
    if(json.code == 200){
        //遍历数据结果
        datas.forEach(function (data) {
            var update_product_map = common.hashMap();
            var insert_product_map = common.hashMap();
            logmsg("------当前数据为--------" +common.toJson(data))
            //如果产品状态为有效
                //查询产品是否已存在
                var product_code=$.queryService.select("md_product").eq("code",data.CodeName).findAll();
                //如果产品已存在，则更新产品信息
                if(product_code.length>0){
                    update_product_map.put('data_source',"PBI");
                    update_product_map.put('id',product_code[0].id);
                    update_product_map.put('refer_id',data.ProductId);
                    update_product_map.put('code',data.CodeName)
                    update_product_map.put('name',data.CodeName);
                    update_product_map.put('is_active',"Y");
                    update_product_map.put('version',product_code[0].version);
                    update_product_map.put('type',"产品");//类型
                    update_product_map.put('category1',"组件")
                    update_product_map.put('description',data.Props.DescriptionShort);
                    update_product_map.put('width',data.Props.ModuleWidth);
                    update_product_map.put('length',data.Props.ModuleLength);
                    update_product_map.put('height',data.Props.ModuleHeight);
                    update_product_map.put('weight',data.Props.ModuleWeight);
                    update_product_list.add(update_product_map)
                }else{
                    //如果产品不存在，则插入新产品信息
                    insert_product_map.put('data_source',"PBI");
                    insert_product_map.put('refer_id',data.ProductId)
                    insert_product_map.put('code',data.CodeName)
                    insert_product_map.put('name',data.CodeName)
                    insert_product_map.put('is_active',"Y")
                    insert_product_map.put('type',"产品");//类型
                    insert_product_map.put('category1',"组件")//一级大类
                    insert_product_map.put('description',data.Props.DescriptionShort)//产品描述
                    insert_product_map.put('width',data.Props.ModuleWidth)//组件宽度
                    insert_product_map.put('length',data.Props.ModuleLength)//长度
                    insert_product_map.put('height',data.Props.ModuleHeight)//高度
                    insert_product_map.put('weight',data.Props.ModuleWeight)//重量
                    insert_product_list.add(insert_product_map)
                }
        })
        //调用成功
        //如果存在插入的产品列表，则批量插入
        if(insert_product_list.length>0){
            $.queryService.batchInsert("md_product",insert_product_list)
        }
        //如果存在更新的产品列表，则批量更新
        if(update_product_list.length>0){
            $.queryService.batchUpdate("md_product",update_product_list,"name","is_active","description","width","height","weight","category1");
        }
        //设置接口状态为正常
        // interface_log_map.put("interface_status","10");	//接口状态-正常
    // }else{
    //     //调用失败
    //     //设置异常信息和接口状态为异常
    //     interface_log_map.put("error_message",returnToken.msg);	//异常信息
    //     interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    //插入接口日志
    common.insertInterfaceLogCommon ($,"tm_mdm_interface_log","product_family","PBI产品族",product_family_json,JSON.parse(returnToken),"PBI")

}



/**
 * 从ERP系统获取A-物料信息
 * 该函数调用ERP系统的接口获取物料数据，并根据获取的数据更新本地数据库
 * 主要流程包括：调用ERP接口获取数据、解析返回的数据、检查物料是否已存在、插入新物料
 */
tasks.get_erp_material = function($){
    logmsg("==================get_erp_material==========开始======")
    var erp_json = common.hashMap();
    // 记录ERP数据初始化日志
    logmsg("the erp_json is " + erp_json);
    // 调用ERP接口获取物料数据
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'get_erp_material_interface',erp_json);
    logmsg("the get_erp_material is " + returnToken);
    // 解析返回的JSON数据
    var json = JSON.parse(returnToken);
    // 记录解析后的数据日志
    logmsg("the json is " + json);
    var interface_log_map = common.hashMap();
    var insert_product_list = common.arrayList();
    var update_product_list = common.arrayList();
    // 提取返回数据中的data部分
    var datas = JSON.parse(returnToken).data
    // 检查接口调用是否成功
    if (JSON.parse(returnToken).bizcode == 10000) {
        // 遍历返回的物料数据
        datas.forEach(function (data) {
            //查找系统中是否存在该物料
            var product_code=$.queryService.select("md_product").eq("code",data.itemNumber).findAll();
            var product_map = common.hashMap();
            logmsg("==================product_code.length============="+ product_code.length)
            // 如果物料不存在于系统中，则准备插入新物料
            if(product_code.length<=0){
                product_map.put('data_source',"ERP");
                product_map.put('refer_id',data.inventoryItemId)
                product_map.put('code',data.itemNumber)
                product_map.put('name',data.itemNumber)
                product_map.put('is_active',"Y")
                product_map.put('category1',"物料");//一级分类
                product_map.put('type',"残次品");//类型
                product_map.put('description',data.description)
                // 将新物料添加到插入列表中
                insert_product_list.add(product_map)
            }else{
                product_map.put('id',product_code[0].id);
                product_map.put('version',product_code[0].version);
                product_map.put('data_source',"ERP");
                product_map.put('refer_id',data.inventoryItemId)
                product_map.put('code',data.itemNumber)
                product_map.put('name',data.itemNumber)
                product_map.put('is_active',"Y")
                product_map.put('category1',"物料");//一级分类
                product_map.put('type',"残次品");//类型
                product_map.put('description',data.description)
                update_product_list.add(product_map)
            }
        })
        // 如果插入列表中有物料，则批量插入数据库
        if(insert_product_list.length>0){
            $.queryService.batchInsert("md_product", insert_product_list);

        }
        if(update_product_list.length>0){
            $.queryService.batchUpdate("md_product",update_product_list,"name","is_active","description","category1","refer_id");
        }
        // 设置接口状态为正常
        interface_log_map.put("interface_status", "10");
    }else{
        // 如果调用失败，记录错误信息和异常状态
        interface_log_map.put("error_message",returnToken.msg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    // 记录接口调用日志
    common.insertInterfaceLogCommon ($,"tm_erp_interface_log","material_distribution","获取erpA-物料",erp_json,JSON.parse(returnToken),"ERP")
}

common.get_erp_material_request = function ($, datas) {
    logmsg("=======组装前的参数为=======" + common.toJson(datas))
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var erp_map = common.hashMap()
        json_data.add(erp_map)
    })
    var json = common.toJson(json_data[0])
    logmsg("====json转换=======" + json)
    return json;
}


/**临时获取MDM物料信息
 **/
tasks.get_mdm_product_temporary = function($){
    //var dataList=$.queryService.select("test").isNull("status").findAll(0,2000);
    var sql = "select * from test where status is null  and  rownum <= 1000";
    var dataList = $.queryService.jdbcTemplate.queryForList(sql);
    var list =common.arrayList();
    var sendMap = common.hashMap();
    dataList.forEach(function (row) {
        list.add(row.code);
    });
    sendMap.put("ids",list);
   // logger.info("--sendMap----" + common.toJson(sendMap));
    //调用接口
    var result = $.getSpringBean("AdapterProtocolService").output("", "material_batch_query_temporary", sendMap); 
    //logger.info("result=="+result)
    //返回参数
    result= JSON.parse(result);
    var retList = result.Data;
    retList.forEach(function (aux) {
        try{
            // 遍历物料数据
                // 创建物料映射对象
             var product_map  = common.hashMap();
            // 填充物料数据
            if (aux.M_Level1_ID!='MR' && aux.M_Level1!='非BOM类物料' ){
                product_map.put('data_source',"MDM");//数据来源
                product_map.put('refer_id',aux.M_ItemID);//外部系统CODE
                product_map.put('code',aux.M_ItemCode);//代码
                product_map.put('name',common.isNullOrEmpty(aux.M_ExternalChineseName) ? aux.M_ItemCode :aux.M_ExternalChineseName);//名称
                product_map.put('is_active',"Y");//是否生效
                product_map.put('type',"物料");//类型
                product_map.put('category1',aux.M_Level1);//一级分类
                product_map.put('category2',aux.M_Level2);//二级分类'
                product_map.put('category3',aux.M_Level3);//三级分类
                product_map.put('category4',aux.M_Level4);//四级分类
                product_map.put('description',aux.M_ItemCategoryDesc);//
                product_map.put('m_item_category_desc',aux.M_ItemCategoryDesc);//
                product_map.put('m_external_japanese_name',aux.M_ExternalJapaneseName);//
                product_map.put('m_external_english_name',aux.M_ExternalEnglishName);//
                product_map.put('m_external_chinese_name',aux.M_ExternalChineseName);//
                product_map.put('m_uom',aux.M_UOM);//
                product_map.put('m_item_status',aux.M_ItemStatus);//
                product_map.put('m_item_template',aux.M_ItemTemplate);//
                product_map.put('m_whether_purchase',aux.M_WhetherPurchase);//
                product_map.put('m_is_request_inspection',aux.M_IsRequestInspection);//
                product_map.put('m_whether_enable_the_avl',aux.M_WhetherEnabletheAVL);//
                product_map.put('m_whether_enable_lot_control',aux.M_WhetherEnableLotControl);//
                product_map.put('m_exp_date',aux.M_Exp_Date);//
                product_map.put('m_makeor_buy',aux.M_MakeorBuy);//
                product_map.put('m_cost_category',aux.M_CostCategory);//
                product_map.put('seg1',aux.Seg1);//
                product_map.put('seg2',aux.Seg2);//
                product_map.put('seg3',aux.Seg3);//
                product_map.put('seg4',aux.Seg4);//
                product_map.put('seg5',aux.Seg5);//
                product_map.put('seg_num',common.isNullOrEmpty(aux.SegNum) ? null :aux.SegNum);//
                // 根据操作类型进行新增或修改操作
                // 查询物料代码是否存在
                var product_code = $.queryService.select("md_product").eq("code", aux.M_ItemCode).find();
                if (product_code == null) {
                    // 新增物料
                    $.queryService.insert("md_product", product_map);
                    message = "新增成功";
                    code = "200";
                } else {
                    // 修改物料
                    $.queryService.createUpdate("md_product").set(product_map).eq("code", aux.M_ItemCode).update();
                    message = "修改成功";
                    code = "200";
                }
               // $.queryService.createUpdate("test").set("status","Y").eq("code", aux.M_ItemCode).update();
                var sql = "update  test set status='Y' where code='" + aux.M_ItemCode + "'";
                 $.queryService.jdbcTemplate.execute(sql);
            }else{
                code="200";
                message="操作成功";
            }
             
        }catch (e) {
            // 异常处理
           
        }
     // 插入接口日志
    // common.insertInterfaceLogCommon ($,"tm_mdm_interface_log","material_distribution","MDM物料下发",jsonData,response,"MDM");
    });
        

}

