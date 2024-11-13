function logmsg(msg) {
    common.getLogger("**********material_interface.js**********").info(msg);
}
/**MDM物料下发接口
 * MDM系统主动发送物料数据到TMS，TMS根据物料数据进行物料维护。
 *
 **/

actions.material_distribution = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var rows = JSON.parse(jsonData);
    var message;
    var code;
    var product_list= common.arrayList();
    logmsg("-----------rows---------"+ common.toJson(rows))
    logmsg("-----------rows---------"+ common.toJson(rows.operatorType))
    try{
        rows.forEach(function(row){
            var product_map  = common.hashMap();

            product_map.put('data_source',"MDM");//数据来源
            product_map.put('refer_id',row.operatorData_cn.M_ItemID);//外部系统CODE
            product_map.put('code',row.operatorData_cn.M_ItemCode);//代码
            product_map.put('name',row.operatorData_cn.M_ExternalChineseName);//名称
            product_map.put('is_active',"Y");//是否生效
            product_map.put('type',"物料");//类型
            product_map.put('category1',row.operatorData_cn.M_Level1);//一级分类
            product_map.put('category2',row.operatorData_cn.M_Level2);//二级分类'
            product_map.put('category3',row.operatorData_cn.M_Level3);//三级分类
            product_map.put('category4',row.operatorData_cn.M_Level4);//四级分类
            product_map.put('description',row.operatorData_cn.M_ItemCategoryDesc);//
            product_map.put('m_item_category_desc',row.operatorData_cn.M_ItemCategoryDesc);//
            product_map.put('m_external_japanese_name',row.operatorData_cn.M_ExternalJapaneseName);//
            product_map.put('m_external_english_name',row.operatorData_cn.M_ExternalEnglishName);//
            product_map.put('m_external_chinese_name',row.operatorData_cn.M_ExternalChineseName);//
            product_map.put('m_uom',row.operatorData_cn.M_UOM);//
            product_map.put('m_item_status',row.operatorData_cn.M_ItemStatus);//
            product_map.put('m_item_template',row.operatorData_cn.M_ItemTemplate);//
            product_map.put('m_whether_purchase',row.operatorData_cn.M_WhetherPurchase);//
            product_map.put('m_is_request_inspection',row.operatorData_cn.M_IsRequestInspection);//
            product_map.put('m_whether_enable_the_avl',row.operatorData_cn.M_WHETHER_ENABLE_THE_AVL);//
            product_map.put('m_whether_enable_lot_control',row.operatorData_cn.M_WhetherEnableLotControl);//
            product_map.put('m_exp_date',row.operatorData_cn.M_Exp_Date);//
            product_map.put('m_makeor_buy',row.operatorData_cn.M_MakeorBuy);//
            product_map.put('m_cost_category',row.operatorData_cn.M_CostCategory);//
            product_map.put('seg1',row.operatorData_cn.M_EXTERNAL_CHINESE_NAME);//
            product_map.put('seg2',row.operatorData_cn.M_EXTERNAL_ENGLISH_NAME);//
            product_map.put('seg3',row.operatorData_cn.M_EXTERNAL_JAPANESE_NAME);//
            product_map.put('seg4',row.operatorData_cn.M_COST_CATEGORY);//
            product_map.put('seg5',row.operatorData_cn.M_WHETHER_ENABLE_LOT_CONTROL);//
            product_map.put('seg_num',row.operatorData_cn.M_ITEM_STATUS);//
            if(row.operatorType=='ADD' || row.operatorType=='UPDATE') {

                var product_code = $.queryService.select("md_product").eq("code", row.operatorData_cn.M_ItemCode).find();
                if (product_code == null) {
                    $.queryService.insert("md_product", product_map);
                    message = "新增成功";
                    code = "200";
                } else {
                    $.queryService.createUpdate("md_product").set(product_map).eq("code", row.operatorData_cn.M_ItemCode).update();
                    message = "修改成功";
                    code = "200";
                }
            }
            response.code = code;
            response.message = message;
        })
    }catch (e) {
        response.code ="400";
        response.message = message;
    }


    common.insertInterfaceLogCommon ($,"tm_mdm_interface_log","material_distribution","MDM物料下发",jsonData,response,"MDM")

}
/**PBI产品族接口
 * TMS定时任务获取产品族数据，并保存到TMS。
 **/
tasks.get_product_family = function($){
    logmsg("==================product_family==========开始======")
    var product_family_json = common.hashMap();
    var interface_log_map = common.hashMap();
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'product_family',product_family_json);
    logmsg("the product_family is " + returnToken);
    var json = JSON.parse(returnToken);
    var datas = json.data.result;
    logmsg("the datas is " + datas);
    logmsg("the datas is----- " + common.toJson(datas));
    var insert_product_list = common.arrayList();
    var update_product_list = common.arrayList();
    if(json.code == 200){
        datas.forEach(function (data) {
            var update_product_map = common.hashMap();
            var insert_product_map = common.hashMap();
            logmsg("------当前数据为--------" +common.toJson(data))
            if( data.Status == "ACTIVE" || data.Status=='NPI-P' || data.Status =='EOP' ){
                var product_code=$.queryService.select("md_product").eq("code",data.CodeName).findAll();
                if(product_code.length>0){
                    update_product_map.put('data_source',"PBI");
                    update_product_map.put('id',product_code[0].id);
                    update_product_map.put('refer_id',data.ProductId);
                    update_product_map.put('code',data.CodeName)
                    update_product_map.put('name',data.CodeName);
                    update_product_map.put('is_active',"Y");
                    update_product_map.put('version',product_code[0].version);
                    update_product_map.put('type',"产品");//类型
                    update_product_map.put('description',data.ProductVersion);
                    update_product_map.put('width',data.Props.ModuleWidth);
                    update_product_map.put('length',data.Props.ModuleLength);
                    update_product_map.put('height',data.Props.ModuleHeight);
                    update_product_map.put('weight',data.Props.ModuleWeight);
                    update_product_list.add(update_product_map)
                }else{
                    insert_product_map.put('data_source',"PBI");
                    insert_product_map.put('refer_id',data.ProductId)
                    insert_product_map.put('code',data.CodeName)
                    insert_product_map.put('name',data.CodeName)
                    insert_product_map.put('is_active',"Y")
                    insert_product_map.put('type',"产品");//类型
                    insert_product_map.put('description',data.ProductVersion)
                    insert_product_map.put('width',data.Props.ModuleWidth)
                    insert_product_map.put('length',data.Props.ModuleLength)
                    insert_product_map.put('height',data.Props.ModuleHeight)
                    insert_product_map.put('weight',data.Props.ModuleWeight)
                    insert_product_list.add(insert_product_map)
                }
            }
        })
        //调用成功
        if(insert_product_list.length>0){
            $.queryService.batchInsert("md_product",insert_product_list)
        }
        if(update_product_list.length>0){
            $.queryService.batchUpdate("md_product",update_product_list,"is_active","description","width","height","weight");
        }
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        //调用失败
        interface_log_map.put("error_message",returnToken.msg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    common.insertInterfaceLogCommon ($,"tm_mdm_interface_log","product_family","PBI产品族",product_family_json,interface_log_map,"PBI")

}


/**
 * 获取erpA-料号接口
 */

tasks.get_erp_material = function($){
    logmsg("==================get_erp_material==========开始======")
    var erp_json = common.hashMap();
    logmsg("the erp_json is " + erp_json);
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'get_erp_material_interface',erp_json);
    logmsg("the get_erp_material is " + returnToken);
    var json = JSON.parse(returnToken);
    logmsg("the json is " + json);
    var interface_log_map = common.hashMap();
    var insert_product_list = common.arrayList();
    var datas = JSON.parse(returnToken).data
    if (JSON.parse(returnToken).bizcode == 10000) {
        datas.forEach(function (data) {
            //查找系统中是否存在该物料
            var product_code=$.queryService.select("md_product").eq("code",data.itemNumber).findAll();
            var product_map = common.hashMap();
            logmsg("==================product_code.length============="+ product_code.length)
            if(product_code.length<=0){
                product_map.put('data_source',"ERP");
                // product_map.put('refer_id',data.ProductId)
                product_map.put('code',data.itemNumber)
                product_map.put('name',data.itemNumber)
                product_map.put('is_active',"Y")
                product_map.put('type',"残次品");//类型
                product_map.put('description',data.description)
                insert_product_list.add(product_map)
            }
        })
        if(insert_product_list.length>0){
            $.queryService.batchInsert("md_product", insert_product_list);

        }
        interface_log_map.put("interface_status", "10");
    }else{
        //调用失败
        interface_log_map.put("error_message",returnToken.msg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    common.insertInterfaceLogCommon ($,"tm_mdm_interface_log","material_distribution","获取erpA-物流",erp_json,interface_log_map,"ERP")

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