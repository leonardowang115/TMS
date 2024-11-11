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
